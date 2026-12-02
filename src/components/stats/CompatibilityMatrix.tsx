/**
 * 相性マトリクス（直接対決pt差）コンポーネント (CompatibilityMatrix.tsx)
 * 行: 自分 / 列: 相手（同卓時のpt差合計）
 */

'use client';

import React from 'react';

interface CompatibilityMatrixProps {
  allPlayerNames: string[];
  matrixMembers: string[];
  setMatrixMembers: React.Dispatch<React.SetStateAction<string[]>>;
  matrixData: Map<string, Map<string, number>>;
}

export const CompatibilityMatrix: React.FC<CompatibilityMatrixProps> = ({
  allPlayerNames,
  matrixMembers,
  setMatrixMembers,
  matrixData,
}) => {
  const maxAbsDiff = React.useMemo(() => {
    let max = 0;
    for (const m1 of matrixMembers) {
      for (const m2 of matrixMembers) {
        if (m1 === m2) continue;
        const diff = Math.abs(matrixData.get(m1)?.get(m2) || 0);
        if (diff > max) max = diff;
      }
    }
    return Math.max(max, 1.0);
  }, [matrixMembers, matrixData]);

  const renderCellContent = (diff: number) => {
    if (diff === 0) {
      return <span className="text-stats-muted tabular-nums">0.0</span>;
    }

    const factor = Math.abs(diff) / maxAbsDiff;
    const isHighlight = factor >= 0.45;

    if (diff > 0) {
      const text = `+${diff.toFixed(1)}`;
      if (isHighlight) {
        return (
          <span className="inline-block px-1.5 py-0.5 rounded-sm bg-slate-elevated border border-stats-plus/50 text-stats-plus font-semibold tabular-nums text-[11px]">
            {text}
          </span>
        );
      }
      return <span className="text-stats-plus font-medium tabular-nums text-xs">{text}</span>;
    } else {
      const text = diff.toFixed(1);
      if (isHighlight) {
        return (
          <span className="inline-block px-1.5 py-0.5 rounded-sm bg-slate-elevated border border-stats-minus/50 text-stats-minus font-semibold tabular-nums text-[11px]">
            {text}
          </span>
        );
      }
      return <span className="text-stats-minus font-medium tabular-nums text-xs">{text}</span>;
    }
  };

  return (
    <section className="flex flex-col gap-3 p-3.5 rounded-md bg-slate-surface border border-slate-border">
      <div>
        <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          相性マトリクス
        </h2>
        <p className="text-[11px] text-stats-muted mt-1 pl-3">
          行: 自分 / 列: 相手（同卓pt差）
        </p>
      </div>

      <div>
        <span className="text-[11px] font-medium text-stats-muted block mb-1.5">分析対象メンバー</span>
        <div className="flex flex-wrap gap-1.5">
          {allPlayerNames.map((name) => {
            const active = matrixMembers.includes(name);
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setMatrixMembers((prev) =>
                    prev.includes(name) ? prev.filter((m) => m !== name) : [...prev, name]
                  );
                }}
                className={`px-2.5 py-1 rounded-sm text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-elevated border-stats-accent text-stats-accent'
                    : 'bg-slate-bg border-slate-border text-stats-muted hover:text-stats-text'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      {matrixMembers.length === 0 ? (
        <div className="p-6 text-center text-stats-muted text-xs bg-slate-bg rounded-sm border border-slate-border">
          分析対象メンバーを選択してください。
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-slate-border bg-slate-bg">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-border text-[11px] font-semibold text-stats-muted bg-slate-surface">
                <th className="py-2 px-3 whitespace-nowrap sticky left-0 z-20 bg-slate-surface border-r border-slate-border">
                  自分 \ 相手
                </th>
                {matrixMembers.map((m) => (
                  <th key={m} className="py-2 px-2 text-center whitespace-nowrap min-w-[4.25rem]">
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-border-subtle">
              {matrixMembers.map((m1) => (
                <tr key={m1} className="hover:bg-slate-elevated/40 transition-colors">
                  <td className="py-2 px-3 font-semibold text-stats-text whitespace-nowrap sticky left-0 z-10 bg-slate-surface border-r border-slate-border">
                    {m1}
                  </td>
                  {matrixMembers.map((m2) => {
                    if (m1 === m2) {
                      return (
                        <td key={m2} className="py-2 px-2 text-center text-stats-muted tabular-nums whitespace-nowrap min-w-[4.25rem]">
                          -
                        </td>
                      );
                    }
                    const diff = matrixData.get(m1)?.get(m2) || 0;
                    return (
                      <td key={m2} className="py-2 px-2 text-center whitespace-nowrap min-w-[4.25rem]">
                        {renderCellContent(diff)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
