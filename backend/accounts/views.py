import json
import re

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from rest_framework import serializers, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from .models import VisitorProfile

User = get_user_model()
PROGRESS_KEYS = {'passport', 'mission'}
PROGRESS_LIMIT = 48 * 1024
USERNAME = re.compile(r'^[\w.-]+$')
INVALID_LOGIN = 'Identifiant ou mot de passe incorrect.'


class AuthThrottle(SimpleRateThrottle):
    """Limits password attempts per client address, signed in or not."""

    scope = 'auth'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


def enforce_csrf(request):
    # DRF only checks CSRF for already authenticated sessions. Sign-in and
    # sign-up are anonymous, so check explicitly to prevent login CSRF.
    SessionAuthentication().enforce_csrf(request)


def validate_progress(value):
    if not isinstance(value, dict) or not set(value) <= PROGRESS_KEYS:
        raise serializers.ValidationError('Progression invalide.')
    if any(part is not None and not isinstance(part, dict) for part in value.values()):
        raise serializers.ValidationError('Progression invalide.')
    if len(json.dumps(value, ensure_ascii=False).encode('utf-8')) > PROGRESS_LIMIT:
        raise serializers.ValidationError('Progression trop volumineuse.')
    return value


class ProgressField(serializers.JSONField):
    def to_internal_value(self, data):
        return validate_progress(super().to_internal_value(data))


class SignupSerializer(serializers.Serializer):
    username = serializers.CharField(min_length=3, max_length=30, trim_whitespace=True)
    password = serializers.CharField(min_length=8, max_length=128, trim_whitespace=False)
    displayName = serializers.CharField(max_length=40, required=False, allow_blank=True, trim_whitespace=True)
    progress = ProgressField(required=False)

    def validate_username(self, value):
        if not USERNAME.match(value):
            raise serializers.ValidationError('Utilisez des lettres, des chiffres, des points, des tirets ou des tirets bas.')
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('Ce nom d’utilisateur est déjà pris.')
        return value

    def validate(self, attrs):
        try:
            validate_password(attrs['password'], User(username=attrs['username']))
        except DjangoValidationError as error:
            raise serializers.ValidationError({'password': list(error.messages)})
        return attrs


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150, trim_whitespace=True)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class ProgressSerializer(serializers.Serializer):
    progress = ProgressField()
    displayName = serializers.CharField(max_length=40, required=False, allow_blank=True, trim_whitespace=True)


class DeleteSerializer(serializers.Serializer):
    password = serializers.CharField(max_length=128, trim_whitespace=False)


def profile_of(user):
    profile, _ = VisitorProfile.objects.get_or_create(user=user)
    return profile


def account_payload(user):
    if not user or not user.is_authenticated:
        return {'user': None, 'progress': None}
    profile = profile_of(user)
    return {
        'user': {'username': user.get_username(), 'displayName': profile.display_name or user.get_username()},
        'progress': profile.progress,
        'updated': profile.updated.isoformat(),
    }


@api_view(['GET'])
def me(request):
    get_token(request)  # Sets the csrftoken cookie the frontend sends back.
    return Response(account_payload(request.user))


@api_view(['POST'])
@throttle_classes([AuthThrottle])
def signup(request):
    enforce_csrf(request)
    serializer = SignupSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    try:
        with transaction.atomic():
            user = User.objects.create_user(username=data['username'], password=data['password'])
            VisitorProfile.objects.create(user=user, display_name=data.get('displayName', ''), progress=data.get('progress', {}))
    except IntegrityError:
        return Response({'username': ['Ce nom d’utilisateur est déjà pris.']}, status=status.HTTP_400_BAD_REQUEST)
    login(request, user)
    return Response(account_payload(user), status=status.HTTP_201_CREATED)


@api_view(['POST'])
@throttle_classes([AuthThrottle])
def signin(request):
    enforce_csrf(request)
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    # Usernames are unique regardless of case (see SignupSerializer), so
    # "Ahmed" and "ahmed" must open the same account.
    data = serializer.validated_data
    match = User.objects.filter(username__iexact=data['username']).values_list('username', flat=True).first()
    user = authenticate(request, username=match or data['username'], password=data['password'])
    if user is None:
        return Response({'detail': INVALID_LOGIN}, status=status.HTTP_400_BAD_REQUEST)
    login(request, user)
    return Response(account_payload(user))


@api_view(['POST'])
def signout(request):
    enforce_csrf(request)
    logout(request)
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def progress(request):
    profile = profile_of(request.user)
    if request.method == 'PUT':
        serializer = ProgressSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile.progress = serializer.validated_data['progress']
        if 'displayName' in serializer.validated_data:
            profile.display_name = serializer.validated_data['displayName']
        profile.save()
    return Response(account_payload(request.user))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AuthThrottle])
def delete_account(request):
    serializer = DeleteSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if not request.user.check_password(serializer.validated_data['password']):
        return Response({'password': ['Mot de passe incorrect.']}, status=status.HTTP_400_BAD_REQUEST)
    user = request.user
    logout(request)
    user.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
