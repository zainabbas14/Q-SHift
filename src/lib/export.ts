export function downloadReport(module: string, data: unknown) {
  const report = {
    project: 'Q-Shift · Quantum Readiness Lab',
    version: '1.0.0',
    module,
    generatedAt: new Date().toISOString(),
    scope:
      'Educational browser-local experiment. Not a security assessment, quantum execution, or production cryptographic service.',
    data,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `q-shift-${module}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
