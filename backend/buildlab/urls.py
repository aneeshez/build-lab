from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),   # Django admin: create users, projects, sprints, tasks by hand
    path('api/', include('core.urls')),
]
