from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse
from django.urls import path, re_path

from accounts import views as accounts

from .views import catalogue, investigation, resolve

DIST = settings.BASE_DIR.parent / 'frontend' / 'dist'


def generated_file(request, filename, content_type, cache_control):
    """Serve one explicitly allow-listed file produced by the frontend build."""
    files = {
        'sw.js': (content_type, cache_control),
        'horizon-connectivity.txt': (content_type, cache_control),
    }
    metadata = files.get(filename)
    if metadata is None:
        raise Http404
    file = (DIST / filename).resolve()
    root = DIST.resolve()
    if file.parent != root or not file.is_file():
        return HttpResponse('Generated frontend resource is unavailable.', status=503, content_type='text/plain; charset=utf-8')
    response = FileResponse(file.open('rb'), content_type=metadata[0])
    response.headers['Cache-Control'] = metadata[1]
    return response


def service_worker(request):
    return generated_file(request, 'sw.js', 'text/javascript; charset=utf-8', 'no-cache, must-revalidate')


def connectivity_probe(request):
    return generated_file(request, 'horizon-connectivity.txt', 'text/plain; charset=utf-8', 'no-store')


def frontend(request):
    index = DIST / 'index.html'
    if not index.is_file():
        return HttpResponse('Build frontend with npm --prefix frontend ci and npm --prefix frontend run build, or open the Vite development server.', status=503)
    return FileResponse(index.open('rb'), content_type='text/html; charset=utf-8')


def asset(request, filename):
    folder = (DIST / 'assets').resolve()
    file = (folder / filename).resolve()
    if file.parent != folder or not file.is_file():
        raise Http404
    response = FileResponse(file.open('rb'))
    if file.suffix in {'.js', '.css'}:
        response.headers['Cache-Control'] = 'public, max-age=31536000, immutable'
    return response


urlpatterns = [
    path('api/exhibits/', catalogue),
    path('api/investigation/', investigation),
    path('api/investigation/resolve/', resolve),
    path('api/account/', accounts.me),
    path('api/account/signup/', accounts.signup),
    path('api/account/login/', accounts.signin),
    path('api/account/logout/', accounts.signout),
    path('api/account/progress/', accounts.progress),
    path('api/account/delete/', accounts.delete_account),
    path('sw.js', service_worker),
    path('horizon-connectivity.txt', connectivity_probe),
    re_path(r'^assets/(?P<filename>[^/]+)$', asset),
    path('', frontend),
]
