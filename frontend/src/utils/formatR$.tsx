export function fmtBrl(v: number) {
  return "R$ " + v.toFixed(2).replace(".", ",");
}