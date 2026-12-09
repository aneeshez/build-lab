from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Project, Review, Sprint, Task, TaskAssignment, TaskEvent, TaskSubmission, Team, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('username', 'first_name', 'last_name', 'role', 'team', 'email')
    list_filter = ('role', 'team')
    fieldsets = BaseUserAdmin.fieldsets + (('Build Lab', {'fields': ('role', 'title', 'team', 'avatar_color', 'roll_no', 'phone')}),)
    add_fieldsets = BaseUserAdmin.add_fieldsets + (('Build Lab', {'fields': ('first_name', 'last_name', 'email', 'role', 'title', 'team')}),)


@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'mentor')


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'team')


@admin.register(Sprint)
class SprintAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'project', 'start_date', 'end_date', 'status')
    list_filter = ('project', 'status')


class TaskAssignmentInline(admin.TabularInline):
    model = TaskAssignment
    extra = 0
    readonly_fields = ('student', 'assigned_by', 'assigned_at', 'note')


class TaskSubmissionInline(admin.TabularInline):
    model = TaskSubmission
    extra = 0
    readonly_fields = ('attempt', 'student', 'note', 'link', 'submitted_at')


class TaskEventInline(admin.TabularInline):
    model = TaskEvent
    extra = 0
    readonly_fields = ('at', 'by', 'type', 'from_value', 'to_value', 'note')


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'project', 'sprint', 'assignee', 'status', 'priority', 'due_date')
    list_filter = ('project', 'status', 'priority')
    search_fields = ('id', 'title')
    inlines = [TaskAssignmentInline, TaskSubmissionInline, TaskEventInline]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('submission', 'decision', 'reviewer', 'reviewed_at')
    list_filter = ('decision',)
