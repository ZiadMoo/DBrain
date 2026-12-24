import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BarChart, LineChart, PieChart, ScatterChart, HeatmapChart, TreemapChart, FunnelChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, TooltipComponent, LegendComponent, VisualMapComponent } from 'echarts/components';
import { init, use, ECharts, EChartsCoreOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { Preferences } from '../core/preferences';
import { ResultRow } from '../core/models';
import { money } from '../mocks/demo';
import { Icon } from './icon';
import { Modal } from './modal';

use([LineChart, BarChart, PieChart, ScatterChart, HeatmapChart, TreemapChart, FunnelChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, VisualMapComponent, CanvasRenderer]);
type ChartType = 'Area' | 'Line' | 'Bar' | 'Horizontal bar' | 'Stacked bar' | 'Donut' | 'Scatter' | 'Heatmap' | 'Treemap' | 'Funnel' | 'Waterfall';
@Component({
  selector: 'app-chart', imports: [Icon, FormsModule, Modal], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="chart-block">
    @if (controls()) {
      <div class="chart-toolbar">
        <div><h3>{{ prefs.t(title()) }}</h3><p>{{ prefs.t(subtitle()) }}</p></div>
        <div class="actions">
          @if (workspaceControls()) {
            <div class="chart-segmented" role="group" [attr.aria-label]="prefs.t('Chart type')">
              @for (option of workspaceTypes; track option) {
                <button class="btn" [class.selected]="type() === option" [attr.aria-pressed]="type() === option" (click)="type.set(option)">{{ prefs.t(option) }}</button>
              }
            </div>
          } @else {
          <select class="small-select" [attr.aria-label]="prefs.t('Chart type')" [ngModel]="type()" (ngModelChange)="type.set($event)">
            @for (option of options(); track option) { <option [value]="option">{{ prefs.t(option) }}</option> }
          </select> }
          <button class="icon-btn bordered" (click)="expanded.set(true)" [attr.aria-label]="prefs.t('Expand chart')" [title]="prefs.t('Expand chart')"><app-icon name="Expand" [size]="15" /></button>
          @if (exportable()) { <button class="icon-btn bordered" (click)="exportImage()" [attr.aria-label]="prefs.t('Download chart')" [title]="prefs.t('Download chart')"><app-icon name="Download" [size]="15" /></button> }
        </div>
      </div>
    }
    <div #canvas class="chart-canvas" [class.chart-large]="large()" role="img" [attr.aria-label]="prefs.t(title())"></div>
  </section>
  @if (expanded()) { <app-modal [title]="prefs.t(title())" [wide]="true" (closed)="expanded.set(false)"><app-chart [rows]="rows()" [title]="title()" [controls]="false" [large]="true" [initial]="type()" [currency]="currency()" /></app-modal> }`,
})
export class Chart {
  readonly rows = input.required<ResultRow[]>();
  readonly title = input('Revenue trend');
  readonly subtitle = input('Net revenue and prior period');
  readonly initial = input<ChartType>('Area');
  readonly breakdown = input(false);
  readonly controls = input(true);
  readonly workspaceControls = input(false);
  readonly workspaceTypes: ChartType[] = ['Line', 'Area', 'Bar'];
  readonly exportable = input(false);
  readonly large = input(false);
  readonly currency = input(true);
  readonly prefs = inject(Preferences);
  readonly type = signal<ChartType>('Area');
  readonly expanded = signal(false);
  readonly options = computed<ChartType[]>(() => this.breakdown()
    ? ['Bar', 'Horizontal bar', 'Stacked bar', 'Donut', 'Treemap', 'Funnel', 'Waterfall']
    : ['Area', 'Line', 'Bar', 'Stacked bar', 'Scatter', 'Heatmap', 'Waterfall']);
  private readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private readonly chart = signal<ECharts | null>(null);
  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.type.set(this.initial());
      const element = this.canvas().nativeElement;
      const chart = init(element, undefined, { renderer: 'canvas' });
      this.chart.set(chart);
      const observer = new ResizeObserver(() => chart.resize());
      observer.observe(element);
      destroyRef.onDestroy(() => { observer.disconnect(); chart.dispose(); });
    });
    effect(() => {
      const chart = this.chart();
      if (!chart) return;
      const rows = this.rows();
      const type = this.type();
      this.prefs.dark();
      const language = this.prefs.language();
      const styles = getComputedStyle(this.canvas().nativeElement);
      const color = (token: string) => styles.getPropertyValue(token).trim();
      const primary = color('--plot-primary');
      const secondary = color('--plot-secondary');
      const muted = color('--dim');
      const border = color('--border');
      const labels = rows.map(row => {
        const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(row.period);
        return month >= 0 ? new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month))) : this.prefs.t(row.period);
      });
      const format = (value: number) => this.currency() ? money(value, language, true) : this.prefs.number(value, 1);
      const legend = [this.prefs.t('Current period'), this.prefs.t('Prior period')];
      const axis = { type: 'value', axisLabel: { color: muted, formatter: format }, splitLine: { lineStyle: { color: border, type: 'dashed' } } };
      const category = { type: 'category', data: labels, axisLabel: { color: muted, margin: 12 }, axisTick: { show: false }, axisLine: { show: false } };
      const option: EChartsCoreOption = {
        color: type === 'Donut'
          ? [secondary, primary, color('--plot-third'), color('--plot-fourth')]
          : [primary, secondary, color('--plot-third'), color('--plot-fourth')],
        textStyle: { fontFamily: color('--app-font'), color: muted },
        animation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
        tooltip: { trigger: 'axis', confine: true, backgroundColor: color('--surface'), borderColor: border, textStyle: { color: color('--fg') }, valueFormatter: format },
        legend: { bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { color: muted, fontSize: 11 } },
      };
      if (type === 'Donut' || type === 'Treemap' || type === 'Funnel') {
        option['tooltip'] = { ...(option['tooltip'] as object), trigger: 'item' };
        option['series'] = [{ type: type === 'Donut' ? 'pie' : type.toLowerCase(), name: legend[0], radius: ['43%', '69%'], center: ['50%', '46%'], data: rows.map((row, i) => ({ name: labels[i], value: row.revenue })), label: { color: muted }, bottom: 25 }];
      } else {
        const horizontal = type === 'Horizontal bar';
        Object.assign(option, { grid: { left: 58, right: 19, top: 13, bottom: 50 }, xAxis: horizontal ? axis : category, yAxis: horizontal ? category : axis });
        if (rows.length > 6) option['dataZoom'] = [{ type: 'inside', start: 0, end: 100 }];
        if (type === 'Heatmap') {
          option['yAxis'] = { ...category, data: legend, axisLabel: { color: muted, width: 52, overflow: 'truncate' } };
          option['visualMap'] = { show: false, min: 0, max: Math.max(...rows.map(row => row.revenue), 1), inRange: { color: [border, secondary, primary] } };
          option['series'] = [{ type: 'heatmap', data: rows.flatMap((row, index) => [[index, 0, row.revenue], [index, 1, row.previous]]) }];
        } else if (type === 'Waterfall') {
          let total = 0;
          const deltas = rows.map(row => row.revenue - row.previous);
          const offsets = deltas.map(delta => { const next = total + delta; const offset = Math.min(total, next); total = next; return offset; });
          option['series'] = [
            { name: 'Offset', type: 'bar', stack: 'delta', data: offsets, silent: true, itemStyle: { color: 'transparent' }, tooltip: { show: false } },
            { name: this.prefs.t('Period change'), type: 'bar', stack: 'delta', data: deltas.map(delta => ({ value: Math.abs(delta), itemStyle: { color: delta < 0 ? color('--red') : primary } })) },
          ];
          option['legend'] = { ...(option['legend'] as object), data: [this.prefs.t('Period change')] };
        } else {
          const line = type === 'Area' || type === 'Line';
          option['series'] = [rows.map(row => row.revenue), rows.map(row => row.previous)].map((data, index) => ({
            name: legend[index], type: line ? 'line' : type === 'Scatter' ? 'scatter' : 'bar', data,
            stack: type === 'Stacked bar' ? 'total' : undefined, smooth: true, symbol: 'circle', symbolSize: index ? 4 : 6,
            lineStyle: { width: index ? 1.5 : 2.5, type: index ? 'dashed' : 'solid' },
            areaStyle: type === 'Area' && !index ? { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: color('--plot-fill') }, { offset: 1, color: color('--plot-fade') }] } } : undefined,
            barMaxWidth: 44, itemStyle: { borderRadius: 3 },
          }));
        }
      }
      chart.setOption(option, { notMerge: true });
    });
  }
  exportImage() {
    const url = this.chart()?.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: getComputedStyle(this.canvas().nativeElement).getPropertyValue('--surface').trim() });
    if (!url) return;
    const link = document.createElement('a');
    link.href = url; link.download = 'analytics-chart.png'; link.click();
  }
}