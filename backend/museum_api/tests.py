from django.test import SimpleTestCase
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from . import urls


class MuseumApiTests(SimpleTestCase):
    def test_generated_worker_and_probe_are_public_and_not_cached(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'sw.js').write_text('self.addEventListener("fetch", () => {});', encoding='utf-8')
            (root / 'horizon-connectivity.txt').write_bytes(b'horizon2046-connectivity-v1\n')
            with patch.object(urls, 'DIST', root):
                worker = self.client.get('/sw.js')
                probe = self.client.get('/horizon-connectivity.txt')
                worker_body = b''.join(worker.streaming_content)
                probe_body = b''.join(probe.streaming_content)
                worker.close()
                probe.close()
        self.assertEqual(worker.status_code, 200)
        self.assertEqual(worker['Content-Type'], 'text/javascript; charset=utf-8')
        self.assertIn('no-cache', worker['Cache-Control'])
        self.assertIn(b'addEventListener', worker_body)
        self.assertEqual(probe.status_code, 200)
        self.assertEqual(probe['Content-Type'], 'text/plain; charset=utf-8')
        self.assertEqual(probe['Cache-Control'], 'no-store')
        self.assertEqual(probe_body, b'horizon2046-connectivity-v1\n')

    def test_worker_and_probe_routes_do_not_shadow_other_paths(self):
        self.assertEqual(self.client.get('/sw.js/extra').status_code, 404)
        self.assertEqual(self.client.get('/assets/sw.js.missing').status_code, 404)
        self.assertEqual(self.client.get('/api/exhibits/').status_code, 200)

    def test_missing_generated_resource_returns_service_unavailable(self):
        with TemporaryDirectory() as directory, patch.object(urls, 'DIST', Path(directory)):
            response = self.client.get('/sw.js')
        self.assertEqual(response.status_code, 503)
        self.assertNotIn('<html', response.content.decode().lower())

    def test_catalogue_has_unique_ids(self):
        response = self.client.get('/api/exhibits/')
        self.assertEqual(response.status_code, 200)
        exhibits = response.json()
        self.assertEqual(len(exhibits), len({exhibit['id'] for exhibit in exhibits}))
        self.assertEqual([exhibit['year'] for exhibit in exhibits], sorted(exhibit['year'] for exhibit in exhibits))

    def test_every_investigation_branch_can_finish(self):
        start = self.client.get('/api/investigation/').json()
        self.assertEqual(start['id'], 'signalement')
        self.assertEqual(len(start['evidence']), 3)
        branches = []
        for choice in start['choices']:
            self.assertNotIn('feedback', choice)
            self.assertTrue(choice['preview'])
            response = self.client.post('/api/investigation/resolve/', {'stage': start['id'], 'choice': choice['id']}, content_type='application/json')
            self.assertEqual(response.status_code, 200)
            branch = response.json()['next']
            branches.append(branch['id'])
            for ending in branch['choices']:
                response = self.client.post('/api/investigation/resolve/', {'stage': branch['id'], 'choice': ending['id']}, content_type='application/json')
                self.assertEqual(response.status_code, 200)
                self.assertIsNone(response.json()['next'])
                self.assertTrue(response.json()['feedback'])
                self.assertTrue(response.json()['outcome'])
        self.assertCountEqual(branches, ['verification', 'correction'])

    def test_choice_from_other_stage_is_rejected(self):
        response = self.client.post('/api/investigation/resolve/', {'stage': 'signalement', 'choice': 'historique'}, content_type='application/json')
        self.assertEqual(response.status_code, 400)

