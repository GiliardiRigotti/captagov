import{describe,expect,it}from"vitest";
import{classifyTransferegov}from"./transferegov";
describe("classificação Transferegov",()=>{
  it("não trata transferência especial como edital aberto",()=>{const result=classifyTransferegov("TRANSFEREGOV_ESPECIAIS",{modalidade_programa:"ESPECIAL"});expect(result.primary).toBe("DESTINED_RESOURCE");expect(result.labels).toContain("SPECIAL_TRANSFER");});
  it("trata TED como inteligência com aviso municipal",()=>{const result=classifyTransferegov("TRANSFEREGOV_TED",{});expect(result.primary).toBe("INTELLIGENCE");expect(result.warning).toMatch(/não representa/);});
  it("trata fundo a fundo como transferência condicionada",()=>{expect(classifyTransferegov("TRANSFEREGOV_FUNDO_A_FUNDO",{}).primary).toBe("CONDITIONAL_TRANSFER");});
  it("só abre programa de Parcerias com prazo vigente",()=>{const now=new Date("2026-07-11T12:00:00-03:00");expect(classifyTransferegov("TRANSFEREGOV_PARCERIAS",{dt_inicio_beneficiario_espontaneo:"2026-07-01",dt_fim_beneficiario_espontaneo:"2026-07-30"},now).primary).toBe("OPEN_PROGRAM");expect(classifyTransferegov("TRANSFEREGOV_PARCERIAS",{dt_fim_beneficiario_espontaneo:"2025-01-01"},now).primary).toBe("INTELLIGENCE");});
});
