import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Activity, ArrowDown, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Bell, BookOpen, Building2, ChartColumn, ChartNoAxesCombined, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, CircleHelp, Clock, Code, Command, Copy, Database, Download, Ellipsis, Expand, Eye, EyeOff, FileChartColumn, GitFork, Globe2, History, KeyRound, LayoutDashboard, LockKeyhole, ListFilter, LogOut, Menu, MessageSquare, Moon, PanelLeftClose, PanelRight, Plus, Search, Send, Settings, Shield, Sparkles, Square, Star, Sun, Table2, ThumbsDown, ThumbsUp, Trash2, Users, Workflow, X, Zap, LucideAngularModule } from 'lucide-angular';

const icons = { Activity, ArrowDown, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Bell, BookOpen, Building2, ChartColumn, ChartNoAxesCombined, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, CircleHelp, Clock, Code, Command, Copy, Database, Download, Ellipsis, Expand, Eye, EyeOff, FileChartColumn, GitFork, Globe2, History, KeyRound, LayoutDashboard, LockKeyhole, ListFilter, LogOut, Menu, MessageSquare, Moon, PanelLeftClose, PanelRight, Plus, Search, Send, Settings, Shield, Sparkles, Square, Star, Sun, Table2, ThumbsDown, ThumbsUp, Trash2, Users, Workflow, X, Zap };
export type IconName = keyof typeof icons;
@Component({
  selector: 'app-icon', imports: [LucideAngularModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<lucide-icon [img]="glyph()" [size]="size()" aria-hidden="true"></lucide-icon>',
  host: { '[style.display]': '"inline-flex"' },
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(18);
  readonly glyph = computed(() => icons[this.name()]);
}