from django.conf import settings
from django.db import models


class VisitorProfile(models.Model):
    """The only data an account keeps: a display name and the museum progress."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='visitor')
    display_name = models.CharField(max_length=40, blank=True)
    progress = models.JSONField(default=dict, blank=True)
    updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.display_name or self.user.get_username()
