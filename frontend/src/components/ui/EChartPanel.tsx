import React, { useEffect, useRef } from "react";
import type { ECharts, EChartsOption } from "echarts";

interface EChartPanelProps {
  option: EChartsOption;
  height?: number;
  className?: string;
}

export const EChartPanel: React.FC<EChartPanelProps> = ({
  option,
  height = 240,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;

    import("echarts").then((echarts) => {
      if (disposed || !el) return;
      const chart = echarts.init(el);
      chartRef.current = chart;
      chart.setOption(option);

      observer = new ResizeObserver(() => {
        chart.resize();
      });
      observer.observe(el);
    });

    return () => {
      disposed = true;
      observer?.disconnect();
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  return <div ref={containerRef} style={{ height }} className={`w-full ${className}`} />;
};
