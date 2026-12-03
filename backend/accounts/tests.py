from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from accounts.views import AuthThrottle

PASSWORD = 'nebuleuse-carene-2046'
PROGRESS = {'passport': {'visited': ['webb', 'crispr']}, 'mission': {'version': 3, 'stage': 'surf', 'namibDecision': 'wait'}}


# The production PBKDF2 hasher is deliberately slow; tests only need a correct one.
@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class AccountTests(TestCase):
    def setUp(self):
        cache.clear()

    def post(self, url, data, client=None):
        return (client or self.client).post(url, data, content_type='application/json')

    def signup(self, username='ada', **extra):
        return self.post('/api/account/signup/', {'username': username, 'password': PASSWORD, **extra})

    def test_guest_has_no_account_and_receives_csrf_cookie(self):
        response = self.client.get('/api/account/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'user': None, 'progress': None})
        self.assertIn('csrftoken', response.cookies)

    def test_signup_keeps_guest_progress_and_opens_session(self):
        response = self.signup(displayName='  Ada L.  ', progress=PROGRESS)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['user'], {'username': 'ada', 'displayName': 'Ada L.'})
        self.assertEqual(response.json()['progress'], PROGRESS)
        me = self.client.get('/api/account/').json()
        self.assertEqual(me['user']['username'], 'ada')
        self.assertEqual(me['progress'], PROGRESS)
        stored = get_user_model().objects.get(username='ada')
        self.assertNotEqual(stored.password, PASSWORD)
        self.assertTrue(stored.check_password(PASSWORD))

    def test_display_name_defaults_to_username(self):
        self.assertEqual(self.signup().json()['user']['displayName'], 'ada')

    def test_signup_rejects_duplicates_weak_passwords_and_bad_names(self):
        self.signup()
        self.client.logout()
        self.assertIn('username', self.signup('ADA').json())
        weak = self.post('/api/account/signup/', {'username': 'grace', 'password': '12345678'})
        self.assertEqual(weak.status_code, 400)
        self.assertIn('password', weak.json())
        self.assertIn('username', self.signup('a b').json())
        self.assertIn('username', self.signup('x').json())

    def test_signup_rejects_unknown_progress_shapes(self):
        for progress in ({'secret': {}}, {'passport': 'visited'}, ['passport']):
            response = self.signup(progress=progress)
            self.assertEqual(response.status_code, 400, progress)
        self.assertFalse(get_user_model().objects.exists())

    def test_login_logout_cycle(self):
        self.signup(progress=PROGRESS)
        self.assertEqual(self.post('/api/account/logout/', {}).status_code, 204)
        self.assertIsNone(self.client.get('/api/account/').json()['user'])
        wrong = self.post('/api/account/login/', {'username': 'ada', 'password': 'mauvais-mot-de-passe'})
        self.assertEqual(wrong.status_code, 400)
        self.assertEqual(wrong.json(), {'detail': 'Identifiant ou mot de passe incorrect.'})
        unknown = self.post('/api/account/login/', {'username': 'personne', 'password': PASSWORD})
        self.assertEqual(unknown.json(), wrong.json())
        response = self.post('/api/account/login/', {'username': 'ada', 'password': PASSWORD})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['progress'], PROGRESS)

    def test_progress_requires_account_and_is_isolated(self):
        self.assertEqual(self.client.get('/api/account/progress/').status_code, 403)
        self.signup(progress=PROGRESS)
        other = Client()
        self.post('/api/account/signup/', {'username': 'grace', 'password': PASSWORD}, client=other)
        update = {'progress': {'passport': {'visited': ['dart']}}, 'displayName': 'Grace'}
        response = other.put('/api/account/progress/', update, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['displayName'], 'Grace')
        self.assertEqual(self.client.get('/api/account/progress/').json()['progress'], PROGRESS)
        self.assertEqual(other.get('/api/account/progress/').json()['progress'], update['progress'])

    def test_progress_update_validates_shape_and_size(self):
        self.signup()
        put = lambda body: self.client.put('/api/account/progress/', body, content_type='application/json')
        self.assertEqual(put({'progress': {'mission': None}}).status_code, 200)
        self.assertEqual(put({'progress': {'other': {}}}).status_code, 400)
        self.assertEqual(put({}).status_code, 400)
        self.assertEqual(put({'progress': {'passport': {'visited': ['x' * 50000]}}}).status_code, 400)

    def test_csrf_is_enforced_on_login_and_session_writes(self):
        browser = Client(enforce_csrf_checks=True)
        blocked = self.post('/api/account/signup/', {'username': 'ada', 'password': PASSWORD}, client=browser)
        self.assertEqual(blocked.status_code, 403)
        token = browser.get('/api/account/').cookies['csrftoken'].value
        signup = browser.post('/api/account/signup/', {'username': 'ada', 'password': PASSWORD},
                              content_type='application/json', headers={'X-CSRFToken': token})
        self.assertEqual(signup.status_code, 201)
        token = browser.cookies['csrftoken'].value
        no_token = browser.put('/api/account/progress/', {'progress': {}}, content_type='application/json')
        self.assertEqual(no_token.status_code, 403)
        saved = browser.put('/api/account/progress/', {'progress': PROGRESS}, content_type='application/json',
                            headers={'X-CSRFToken': token})
        self.assertEqual(saved.status_code, 200)

    def test_delete_account_requires_password(self):
        self.signup()
        self.assertEqual(self.post('/api/account/delete/', {'password': 'mauvais'}).status_code, 400)
        self.assertEqual(self.post('/api/account/delete/', {'password': PASSWORD}).status_code, 204)
        self.assertFalse(get_user_model().objects.exists())
        self.assertIsNone(self.client.get('/api/account/').json()['user'])

    def test_password_attempts_are_rate_limited(self):
        with mock.patch.object(AuthThrottle, 'rate', '3/min', create=True):
            codes = [self.post('/api/account/login/', {'username': 'ada', 'password': 'x'}).status_code for _ in range(4)]
        self.assertEqual(codes, [400, 400, 400, 429])

    def test_login_username_is_case_insensitive(self):
        self.signup('Ahmed')
        self.client.logout()
        response = self.post('/api/account/login/', {'username': 'ahmed', 'password': PASSWORD})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['username'], 'Ahmed')
