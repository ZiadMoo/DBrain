import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';
import { Icon } from './icon';
import { Modal } from './modal';
import { Preferences } from '../core/preferences';

@Component({
  selector: 'app-graph', imports: [Icon, Modal], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="graph-wrap">
    <div class="chart-toolbar"><div><h3>{{ prefs.t(lineage() ? 'SQL lineage' : 'Table relationships') }}</h3><p>{{ prefs.t('Select a node to trace its dependencies.') }}</p></div><div class="actions">
    @if (lineage()) { <button class="btn" (click)="columns.update(value => !value)">{{ prefs.t(columns() ? 'Table level' : 'Column level') }}</button> }
    <button class="btn" (click)="fit()">{{ prefs.t('Fit view') }}</button>
    @if (!embedded()) { <button class="icon-btn bordered" (click)="expanded.set(true)" [attr.aria-label]="prefs.t('Expand graph')"><app-icon name="Expand" [size]="16" /></button> }</div></div>
    <div class="graph-canvas" #canvas role="img" [attr.aria-label]="prefs.t('Dependency graph')"></div>
    @if (selected(); as node) { <p class="graph-node"><app-icon name="GitFork" /> <strong dir="ltr">{{ node }}</strong> · {{ prefs.t('Connected sources and outputs highlighted') }}</p> }
  </div>
  @if (expanded()) { <app-modal [title]="prefs.t('Dependency graph')" [wide]="true" (closed)="expanded.set(false)"><app-graph [table]="table()" [lineage]="lineage()" [embedded]="true" [source]="source()" [allowedColumns]="allowedColumns()" [breakdown]="breakdown()" /></app-modal> }`,
})
export class Graph {
  readonly table = input.required<string>();
  readonly lineage = input(false);
  readonly embedded = input(false);
  readonly source = input('analytics');
  readonly allowedColumns = input<string[]>([]);
  readonly breakdown = input(false);
  readonly prefs = inject(Preferences);
  readonly expanded = signal(false);
  readonly columns = signal(false);
  readonly selected = signal('');
  private readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private readonly graph = signal<Core | null>(null);
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const element = this.canvas().nativeElement;
      const graph = cytoscape({ container: element, minZoom: 0.3, maxZoom: 2.8 });
      this.graph.set(graph);
      const observer = new ResizeObserver(() => { graph.resize(); graph.fit(undefined, 26); });
      observer.observe(element);
      graph.on('tap', 'node', event => {
        const node = event.target;
        this.selected.set(node.data('label'));
        graph.elements().addClass('dim');
        node.union(node.predecessors()).union(node.successors()).removeClass('dim');
      });
      graph.on('tap', event => {
        if (event.target !== graph) return;
        this.selected.set(''); graph.elements().removeClass('dim');
      });
      destroy.onDestroy(() => { observer.disconnect(); graph.destroy(); });
    });
    effect(() => {
      const graph = this.graph();
      if (!graph) return;
      const lineage = this.lineage();
      const columnLevel = this.columns();
      this.prefs.dark();
      const styles = getComputedStyle(this.canvas().nativeElement);
      const color = (token: string) => styles.getPropertyValue(token).trim();
      const edgeColor = color('--plot-primary');
      const nodes = lineage ? [
        ['db', this.source()], ['table', this.table()],
        ...(columnLevel ? this.allowedColumns().filter(column => ['net_amount', 'status', this.breakdown() ? 'region' : 'posted_at'].includes(column)).map(column => [column, column]) : []),
        ['filter', this.prefs.t('Posted filter')], ['aggregation', 'SUM / COUNT'], ['result', this.prefs.t('Result set')],
      ] : [['customers', 'customers'], ['table', this.table()], ['regions', 'regions'], ['payments', 'payments']];
      const edges = lineage ? [
        ['db', 'table'], ...(columnLevel ? nodes.slice(2, -3).flatMap(([column]) => [['table', column], [column, 'filter']]) : [['table', 'filter']]), ['filter', 'aggregation'], ['aggregation', 'result'],
      ] : [['customers', 'table'], ['regions', 'table'], ['table', 'payments']];
      const elements: ElementDefinition[] = [...nodes.map(([id, label]) => ({ data: { id, label } })), ...edges.map(([source, target], index) => ({ data: { id: 'e' + index, source, target } }))];
      graph.elements().remove();
      graph.add(elements);
      graph.style([
        { selector: 'node', style: { label: 'data(label)', shape: 'roundrectangle', 'background-color': color('--accent-soft'), 'border-color': color('--plot-primary'), 'border-width': 1, color: color('--fg'), width: 116, height: 38, 'font-size': 11, 'text-valign': 'center', 'text-halign': 'center', 'text-max-width': '108px', 'text-wrap': 'ellipsis' } },
        { selector: 'edge', style: { width: 1.6, 'line-color': edgeColor, 'target-arrow-color': edgeColor, 'target-arrow-shape': 'triangle', 'curve-style': 'bezier' } },
        { selector: '.dim', style: { opacity: 0.24 } },
      ]);
      graph.layout({ name: 'breadthfirst', directed: true, grid: true, padding: 20, spacingFactor: 1.15 }).run();
    });
  }
  fit() { this.graph()?.fit(undefined, 26); }
}