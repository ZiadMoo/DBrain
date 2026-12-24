import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-login-illustration',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login-illustration.html',
})
export class LoginIllustration {
  readonly question = 'How did monthly revenue trend across all regions?';
  readonly cycle = 8;
  readonly showGuides = new URLSearchParams(globalThis.location?.search).has('flow-guides');
  readonly paths = [
    { name: 'Search to database', start: 1.5, arrival: 2.6, width: 3.4, d: 'M 395,459 C 444,483 503,515 552,542 C 609,574 605,597 551,629 L 466,680 C 427,704 435,728 472,750 L 526,780 C 580,809 626,776 676,747 L 711,726' },
    { name: 'Database to SQL', start: 2.7, arrival: 3.7, width: 3.2, d: 'M 907,658 C 946,641 968,625 975,593 C 983,556 1008,540 1067,518' },
    { name: 'Database to chart, upper', start: 2.75, arrival: 3.75, width: 2.5, d: 'M 923,833 L 1000,864' },
    { name: 'Database to chart, lower', start: 2.85, arrival: 3.85, width: 2.5, d: 'M 862,858 L 922,898' },
    { name: 'Lower left, upper trace', start: 2.62, arrival: 3.5, width: 1.5, d: 'M 400,899 L 462,863 L 498,863 L 516,872 L 553,872 L 647,816' },
    { name: 'Lower left, middle trace', start: 2.68, arrival: 3.6, width: 1.5, d: 'M 455,983 L 523,943 L 688,846' },
    { name: 'Lower left, lower trace', start: 2.75, arrival: 3.7, width: 1.5, d: 'M 612,1012 L 672,976 Q 681,971 680,958 Q 680,950 674,946 L 655,935 Q 647,930 648,921 Q 648,913 656,908 L 737,859' },
    { name: 'Right, upper trace', start: 2.75, arrival: 3.7, width: 1.5, d: 'M 913,716 L 1007,663 L 1020,645 L 1081,609' },
    { name: 'Right, middle trace', start: 2.84, arrival: 3.8, width: 1.5, d: 'M 908,751 L 1014,687 L 1075,687' },
    { name: 'Right, lower trace', start: 2.94, arrival: 3.9, width: 1.5, d: 'M 950,774 L 1023,705 L 1080,705 L 1140,672' },
    { name: 'SQL to upper panel', start: 3.7, arrival: 4.22, width: 1.8, d: 'M 1144,379 L 1144,347 Q 1144,325 1162,335 L 1195,352' },
    { name: 'SQL to lower panel', start: 3.72, arrival: 4.25, width: 1.8, d: 'M 1250,537 L 1278,553' },
    { name: 'Chart trend', start: 3.75, arrival: 4.32, width: 3.1, d: 'M 1005,915 L 1066,830 L 1118,847 L 1194,733' },
  ];

  motionTimes(start: number, arrival: number) {
    return this.timeline(0, start, arrival, this.returnAt(arrival), this.returnAt(start), this.cycle);
  }

  facingTimes(arrival: number) {
    return this.timeline(0, this.returnAt(arrival), this.cycle);
  }

  opacityTimes(start: number) {
    const end = this.returnAt(start);
    return this.timeline(0, start, start + .12, end - .12, end, this.cycle);
  }

  private returnAt(outboundTime: number) {
    return 9 - outboundTime;
  }

  private timeline(...seconds: number[]) {
    return seconds.map(time => time / this.cycle).join(';');
  }
}
