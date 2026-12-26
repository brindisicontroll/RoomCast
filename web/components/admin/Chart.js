'use client';
import { useState } from 'react';

const SERIES = [['views', 'Visite (tutte)', 'var(--s1)'], ['visitors', 'Visitatori (con cookie)', 'var(--s2)']];
const date = d => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });

export default function Chart({ days }) {
  const [at, setAt] = useState(null);
  const [table, setTable] = useState(false);
  const max = Math.max(4, ...days.flatMap(d => [d.views, d.visitors]));
  const top = Math.ceil(max / 4) * 4;
  const day = at === null ? null : days[at];
  return (
    <section className="panel">
      <header>
        <h2>Ultimi 30 giorni</h2>
        <div className="legend">{SERIES.map(([k, label, color]) => <span key={k}><i style={{ background: color }} />{label}</span>)}</div>
        <button type="button" onClick={() => setTable(!table)}>{table ? 'Grafico' : 'Tabella'}</button>
      </header>
      {table ? (
        <div className="scroll"><table><thead><tr><th>Giorno</th>{SERIES.map(s => <th key={s[0]}>{s[1]}</th>)}<th>Pagine viste</th></tr></thead>
          <tbody>{[...days].reverse().map(d => <tr key={d.day}><td>{date(d.day)}</td><td>{d.views}</td><td>{d.visitors}</td><td>{d.pageviews}</td></tr>)}</tbody></table></div>
      ) : (
        <div className="chart">
          <div className="yaxis">{[4, 3, 2, 1, 0].map(n => <span key={n}>{top / 4 * n}</span>)}</div>
          <div className="plot" onMouseLeave={() => setAt(null)}>
            {days.map((d, i) => (
              <button type="button" key={d.day} className={at === i ? 'on' : ''} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)}
                aria-label={`${date(d.day)}: ${d.views} visite, ${d.visitors} visitatori`}>
                {SERIES.map(([k, , color]) => <i key={k} style={{ height: `${d[k] / top * 100}%`, background: color }} />)}
              </button>
            ))}
            {day && <div className="tip" style={{ left: `${Math.min(82, Math.max(18, (at + .5) / days.length * 100))}%` }}>
              <b>{date(day.day)}</b>{SERIES.map(([k, label, color]) => <span key={k}><i style={{ background: color }} />{label}<em>{day[k]}</em></span>)}
              <span>Pagine viste<em>{day.pageviews}</em></span></div>}
          </div>
          <div className="xaxis"><span>{date(days[0].day)}</span><span>{date(days[14].day)}</span><span>{date(days[29].day)}</span></div>
        </div>
      )}
    </section>
  );
}
