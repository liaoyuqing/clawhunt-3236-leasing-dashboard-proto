interface VacancyBin {
  key: string;
  label: string;
  rooms: number;
  area: number;
}

export default function VacancyChart({ bins }: { bins: VacancyBin[] }) {
  const max = Math.max.apply(null, bins.map((bin) => bin.rooms));
  return (
    <div className="vacancy" data-testid="vacancy-chart">
      {bins.map((bin) => (
        <div key={bin.key} className="vacancy-row" data-testid={'vacancy-' + bin.key}>
          <span className="vacancy-label">{bin.label}</span>
          <span className="vacancy-track">
            <span className="vacancy-fill" style={{ width: (bin.rooms / max) * 100 + '%' }} />
          </span>
          <span className="vacancy-value">
            <b>{bin.rooms}</b> 间 · {bin.area} ㎡
          </span>
        </div>
      ))}
      <p className="chart-note">按房源最近一次空置起始日计算时长，合计 29 间空置房源。</p>
    </div>
  );
}
