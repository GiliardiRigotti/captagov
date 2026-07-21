import{describe,expect,it}from"vitest";
import{classifyEdital}from"./sctransferencias";
describe("classificação SC Transferências",()=>{
  const now=new Date("2026-07-21T12:00:00-03:00");
  it("abre edital 'Disponível' com janela de proposta vigente",()=>{const result=classifyEdital({disponibilidade:"Disponível",dtinicioproposta:"2026-06-17T03:00:00.000Z",dtterminoproposta:"2026-08-01T03:00:00.000Z"},now);expect(result.primary).toBe("OPEN_PROGRAM");expect(result.evidence.join(" ")).toMatch(/2026-08-01/);});
  it("não abre edital 'Indisponível'",()=>{expect(classifyEdital({disponibilidade:"Indisponível",dtterminoproposta:"2026-05-17T03:00:00.000Z"},now).primary).toBe("MONITORING");});
  it("não abre edital 'Disponível' com janela encerrada",()=>{expect(classifyEdital({disponibilidade:"Disponível",dtterminoproposta:"2026-05-17T03:00:00.000Z"},now).primary).toBe("MONITORING");});
});
