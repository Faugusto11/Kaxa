import React, { useState } from "react";
import ConsultaSemNotaFiscal from "./ConsultaSemNotaFiscal/ConsultaSemNotaFiscal";
import ConsultaComNotaFiscal from "./ConsultaComNotaFiscal/ConsultaComNotaFiscal";

export interface Step1Props {
  setSemNotaFiscal: React.Dispatch<React.SetStateAction<boolean>>;
}

/* ── STEP 1: CONSULTA ── */
function Step1() {
  const [semNotaFiscal, setSemNotaFiscal] = useState(false);

  return semNotaFiscal ? <ConsultaSemNotaFiscal setSemNotaFiscal={setSemNotaFiscal}/> : <ConsultaComNotaFiscal setSemNotaFiscal={setSemNotaFiscal} />;
}

export default Step1;
