/** Structural match for legacy TimeGrade; returned state is borrowed for one frame. */
export interface M37TimeGrade {
  night: number; gold: number; blue: number; dawn: number;
  gloom: number; exposure: number; fogMul: number;
}
export interface M37GradeBridge {
  step(target: M37TimeGrade, dt: number, admitted: boolean): M37TimeGrade;
  reset(): void;
}
export function createM37WebGradeBridge(): M37GradeBridge;
