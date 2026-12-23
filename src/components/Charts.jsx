import { useEffect, useRef, useState } from "react";
import { formatDate } from "../lib/helpers";

/*
 * Attendance charts, drawn as plain SVG/HTML.
 * Colors (validated for colour-vision deficiency): present = brand blue,
 * absent = orange. Text always uses text tokens, never a series color.
 * Every mark has a hover/focus tooltip; the 75% requirement is a dashed reference line.
 */

export const TARGET_RATE = 75;

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function shortDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** Column path with a 4px rounded top and a square base. */
function columnPath(x, y, width, height) {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

function Tooltip({ left, top, title, rows }) {
  return (
    <div className="chart-tooltip" style={{ left, top }} role="presentation">
      <strong>{title}</strong>
      {rows.map(([label, value]) => (
        <span key={label}>
          <span>{label}</span>
          <b>{value}</b>
        </span>
      ))}
    </div>
  );
}

/**
 * Daily attendance rate as columns, oldest to newest.
 * points: [{ date, present, total, rate }]
 */
export function TrendChart({ points, height = 220, emptyText = "No attendance recorded yet." }) {
  if (!points.length) {
    return <p className="chart-empty">{emptyText}</p>;
  }
  return <TrendCanvas points={points} height={height} />;
}

function TrendCanvas({ points, height }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const [showTable, setShowTable] = useState(false);

  const pad = { top: 18, right: 78, bottom: 28, left: 40 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const band = points.length ? plotW / points.length : 0;
  const barW = Math.max(4, Math.min(24, band * 0.6));
  const y = rate => pad.top + plotH - (rate / 100) * plotH;
  const labelEvery = Math.max(1, Math.ceil(56 / Math.max(band, 1)));
  const last = points.length - 1;
  const hovered = active === null ? null : points[active];

  return (
    <div className="chart">
      <div className="chart-canvas" ref={ref} style={{ height }} onMouseLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label="Daily attendance rate">
            {[0, 50, 100].map(tick => (
              <g key={tick}>
                <line className="chart-grid" x1={pad.left} x2={pad.left + plotW} y1={y(tick)} y2={y(tick)} />
                <text className="chart-axis" x={pad.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
                  {tick}%
                </text>
              </g>
            ))}
            {points.map((point, index) => {
              const x = pad.left + band * index + (band - barW) / 2;
              const h = Math.max(2, (point.rate / 100) * plotH);
              const dim = active !== null && active !== index;
              return (
                <g key={point.date}>
                  <path
                    className={`chart-col ${dim ? "dim" : ""}`}
                    d={columnPath(x, pad.top + plotH - h, barW, h)}
                  />
                  {index === last && (
                    <text className="chart-value" x={x + barW / 2} y={pad.top + plotH - h - 6} textAnchor="middle">
                      {point.rate}%
                    </text>
                  )}
                  {(index % labelEvery === 0 || index === last) &&
                    (index === last || last - index >= labelEvery) && (
                      <text className="chart-axis" x={x + barW / 2} y={height - 8} textAnchor="middle">
                        {shortDate(point.date)}
                      </text>
                    )}
                  <rect
                    className="chart-hit"
                    x={pad.left + band * index}
                    y={pad.top}
                    width={band}
                    height={plotH}
                    tabIndex={0}
                    aria-label={`${formatDate(point.date)}: ${point.rate}% present, ${point.present} of ${point.total}`}
                    onMouseEnter={() => setActive(index)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                  />
                </g>
              );
            })}
            <line
              className="chart-target"
              x1={pad.left}
              x2={pad.left + plotW}
              y1={y(TARGET_RATE)}
              y2={y(TARGET_RATE)}
            />
            <text className="chart-target-label" x={pad.left + plotW + 6} y={y(TARGET_RATE)} dy="0.32em">
              {TARGET_RATE}% target
            </text>
          </svg>
        )}
        {hovered && (
          <Tooltip
            left={Math.min(Math.max(pad.left + band * active + band / 2, 70), width - 70)}
            top={Math.max(0, y(hovered.rate) - 74)}
            title={formatDate(hovered.date)}
            rows={[
              ["Attendance", `${hovered.rate}%`],
              ["Present", `${hovered.present} of ${hovered.total}`],
            ]}
          />
        )}
      </div>
      <div className="chart-foot">
        <span>
          Last {points.length} day{points.length === 1 ? "" : "s"} with attendance
        </span>
        <button type="button" className="link-btn" onClick={() => setShowTable(value => !value)} aria-expanded={showTable}>
          {showTable ? "Hide table" : "Show table"}
        </button>
      </div>
      {showTable && (
        <div className="table-wrap chart-table">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Present</th>
                <th>Marked</th>
                <th>Attendance</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map(point => (
                <tr key={point.date}>
                  <td>{formatDate(point.date)}</td>
                  <td>{point.present}</td>
                  <td>{point.total}</td>
                  <td>{point.rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * Attendance rate per group (classroom, subject) as horizontal bars.
 * rows: [{ id, name, present, total, rate }]
 */
export function RateBars({ rows, emptyText = "No attendance recorded yet." }) {
  const [active, setActive] = useState(null);

  if (!rows.length) {
    return <p className="chart-empty">{emptyText}</p>;
  }

  return (
    <div className="rate-bars">
      <ul onMouseLeave={() => setActive(null)}>
        {rows.map(row => (
          <li
            key={row.id}
            className={`rate-row ${active !== null && active !== row.id ? "dim" : ""}`}
            tabIndex={0}
            aria-label={`${row.name}: ${row.rate}% present, ${row.present} of ${row.total}`}
            onMouseEnter={() => setActive(row.id)}
            onFocus={() => setActive(row.id)}
            onBlur={() => setActive(null)}
          >
            <span className="rate-name" title={row.name}>
              {row.name}
            </span>
            <span className="rate-track">
              <span className="rate-fill" style={{ width: `${Math.max(row.rate, 1)}%` }} />
              <span className="rate-target" style={{ left: `${TARGET_RATE}%` }} aria-hidden="true" />
            </span>
            <span className="rate-value">{row.rate}%</span>
            {active === row.id && (
              <Tooltip
                left="50%"
                top={-58}
                title={row.name}
                rows={[
                  ["Present", `${row.present} of ${row.total}`],
                  ["Absent", row.total - row.present],
                ]}
              />
            )}
          </li>
        ))}
      </ul>
      <p className="chart-foot">
        <span>
          <span className="rate-target-key" aria-hidden="true" /> {TARGET_RATE}% attendance requirement
        </span>
      </p>
    </div>
  );
}

/** Present vs absent share. */
export function AttendanceDonut({ present, absent }) {
  const total = present + absent;
  const rate = total ? Math.round((present / total) * 100) : 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const gap = present && absent ? 3 : 0; // surface gap between the two segments
  const presentLength = total ? Math.max(0, (present / total) * circumference - gap) : 0;
  const absentLength = total ? Math.max(0, (absent / total) * circumference - gap) : 0;

  return (
    <div className="donut-wrap">
      <div className="donut-chart">
        <svg viewBox="0 0 128 128" role="img" aria-label={`${rate}% present: ${present} present, ${absent} absent`}>
          <circle className="donut-empty-ring" cx="64" cy="64" r={radius} />
          {present > 0 && (
            <circle
              className="donut-present"
              cx="64"
              cy="64"
              r={radius}
              strokeDasharray={`${presentLength} ${circumference - presentLength}`}
              strokeDashoffset={-gap / 2}
            >
              <title>{`Present: ${present}`}</title>
            </circle>
          )}
          {absent > 0 && (
            <circle
              className="donut-absent"
              cx="64"
              cy="64"
              r={radius}
              strokeDasharray={`${absentLength} ${circumference - absentLength}`}
              strokeDashoffset={-(presentLength + gap * 1.5)}
            >
              <title>{`Absent: ${absent}`}</title>
            </circle>
          )}
        </svg>
        <div className="donut-center">
          <strong>{rate}%</strong>
          <span>Present</span>
        </div>
      </div>
      <ul className="donut-legend">
        <li>
          <span className="legend-dot present" />
          <span>Present</span>
          <strong>{present}</strong>
        </li>
        <li>
          <span className="legend-dot absent" />
          <span>Absent</span>
          <strong>{absent}</strong>
        </li>
      </ul>
    </div>
  );
}
