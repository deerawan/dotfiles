import { LabelledButton } from "./Toolbar";

type Row = { step: number; actual: number; target: number };

const WIDTH = 400;
const HEIGHT = 200;
const LABEL_GUTTER = 60;

type TrendPanelProps = { rows: [Row, Row, ...Row[]]; maxValue: number; onRefresh: () => void };

export function TrendPanel({ rows, maxValue, onRefresh }: TrendPanelProps) {
  const toX = (index: number) => (index / (rows.length - 1)) * (WIDTH - LABEL_GUTTER);
  const toY = (value: number) => HEIGHT - (value / maxValue) * HEIGHT;
  const toPath = (values: number[]) =>
    values.map((value, i) => `${i ? "L" : "M"}${toX(i)},${toY(value)}`).join(" ");
  const last = rows[rows.length - 1];
  const labelX = WIDTH - LABEL_GUTTER + 4;

  return (
    <section>
      <h1>Trend</h1>
      <LabelledButton label="Refresh trend" icon="↻" onPress={onRefresh} />
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        overflow="visible"
        role="img"
        aria-label="Actual and target trend, values in the table below"
      >
        <path d={toPath(rows.map((row) => row.actual))} fill="none" stroke="#D07346" strokeWidth="2" />
        <text x={labelX} y={toY(last.actual)}>
          Actual
        </text>
        <path
          d={toPath(rows.map((row) => row.target))}
          fill="none"
          stroke="#7554B6"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        <text x={labelX} y={toY(last.target)}>
          Target
        </text>
      </svg>
      <table>
        <thead>
          <tr>
            <th scope="col">Step</th>
            <th scope="col">Actual</th>
            <th scope="col">Target</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.step}>
              <th scope="row">{row.step}</th>
              <td>{row.actual}</td>
              <td>{row.target}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
