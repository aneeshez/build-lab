from django.urls import path

from . import views

# Everything is under /api/ (see buildlab/urls.py).
urlpatterns = [
    path('auth/login/', views.login),
    path('auth/logout/', views.logout),
    path('me/', views.me),
    path('users/', views.users),
    path('users/<str:username>/', views.user_detail),
    path('projects/', views.projects),
    path('projects/<slug:pk>/', views.project_detail),
    path('sprints/', views.sprints),
    path('sprints/<str:pk>/', views.sprint_detail),
    path('tasks/', views.tasks),
    path('tasks/<str:pk>/', views.task_detail),
    path('tasks/<str:pk>/assign/', views.task_assign),
    path('tasks/<str:pk>/submit/', views.task_submit),
    path('tasks/<str:pk>/review/', views.task_review),
    path('tasks/<str:pk>/submissions/', views.task_submissions),
    path('overview/', views.overview),
    path('members/<str:username>/', views.member_detail),
]
