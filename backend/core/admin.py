from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Project, Sprint, Task, TaskEvent, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('username', 'first_name', 'last_name', 'role', 'team', 'email')
    list_filter = ('role', 'team')
    fieldsets = BaseUserAdmin.fieldsets + (('Build Lab', {'fields': ('role', 'title', 'team', 'avatar_color', 'roll_no', 'phone')}),)
    add_fieldsets = BaseUserAdmin.add_fieldsets + (('Build Lab', {'fields': ('first_name', 'last_name', 'email', 'role', 'title', 'team')}),)


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'team_name', 'mentor')


@admin.register(Sprint)
class SprintAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'project', 'start_date', 'end_date', 'status')
    list_filter = ('project', 'status')


class TaskEventInline(admin.TabularInline):
    model = TaskEvent
    extra = 0
    readonly_fields = ('at', 'by', 'type', 'from_value', 'to_value', 'note')


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'project', 'sprint', 'assignee', 'status', 'priority', 'due_date')
    list_filter = ('project', 'status', 'priority')
    search_fields = ('id', 'title')
    inlines = [TaskEventInline]
