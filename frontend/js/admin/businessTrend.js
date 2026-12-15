const chartDate = (value, options) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' })
  .format(new Date(value + 'Z'));

export const bucketLabel = (bucket, grain) => chartDate(bucket, grain === 'hour'
  ? { hour: 'numeric' }
  : grain === 'month' ? { month: 'short' } : { month: 'short', day: 'numeric' });

export const periodLabel = ({ start, end }) => {
  const format = value => chartDate(value, { month: 'short', day: 'numeric', year: 'numeric' });
  const first = format(start);
  const last = format(end);
  return first === last ? first : first + ' – ' + last;
};

const axisMoney = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2,
});

export const drawTrend = (canvas, points, series, grain) => {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height || !points.length) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.font = '12px system-ui, sans-serif';
  const styles = getComputedStyle(canvas);
  const axis = styles.getPropertyValue('--analytics-muted').trim();
  const border = styles.getPropertyValue('--analytics-border').trim();

  const values = series.flatMap(({ key }) => points.map(p => p[key]).filter(Number.isFinite));
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const roughStep = (max - min || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = ([1, 2, 5, 10].find(n => n * magnitude >= roughStep) || 10) * magnitude;
  const bottom = Math.floor(min / step) * step;
  const top = Math.ceil((max === min ? max + 1 : max) / step) * step;
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, index) => bottom + step * index);
  const left = Math.max(...ticks.map(tick => ctx.measureText(axisMoney.format(tick)).width)) + 13;
  const right = width - 18;
  const plotHeight = height - 44;
  const y = value => 14 + (top - value) / (top - bottom) * plotHeight;
  const x = index => points.length === 1 ? (left + right) / 2 : left + index * (right - left) / (points.length - 1);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  for (const tick of ticks) {
    ctx.strokeStyle = border;
    ctx.lineWidth = tick === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(left, y(tick));
    ctx.lineTo(right, y(tick));
    ctx.stroke();
    ctx.fillStyle = axis;
    ctx.fillText(axisMoney.format(tick), left - 8, y(tick));
  }

  const count = Math.min(points.length, Math.max(2, Math.floor((right - left) / 66)));
  ctx.textAlign = 'center';
  ctx.fillStyle = axis;
  for (let i = 0; i < count; i++) {
    const index = count === 1 ? 0 : Math.round(i * (points.length - 1) / (count - 1));
    const label = bucketLabel(points[index].bucket, grain);
    const position = Math.max(26, Math.min(width - 26, x(index)));
    ctx.fillText(label, position, height - 12);
  }

  for (const { key, color, dash } of series) {
    ctx.strokeStyle = ctx.fillStyle = styles.getPropertyValue(color).trim();
    ctx.lineWidth = 2.5;
    ctx.setLineDash(dash);
    ctx.beginPath();
    let connected = false;
    points.forEach((point, index) => {
      if (point[key] === null) {
        connected = false;
        return;
      }
      if (connected) ctx.lineTo(x(index), y(point[key]));
      else ctx.moveTo(x(index), y(point[key]));
      connected = true;
    });
    ctx.stroke();
    ctx.setLineDash([]);
    points.forEach((point, index) => {
      if (point[key] === null) return;
      if (!point.orders && points.length > 16) return;
      ctx.beginPath();
      ctx.arc(x(index), y(point[key]), 2.6, 0, Math.PI * 2);
      ctx.fill();
    });
  }
};
