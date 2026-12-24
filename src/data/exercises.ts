import raw from './exercises.txt?raw'
import type { MuscleId } from './muscles'
import { parseExercises } from './parse'

export type Equipment = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight' | 'kettlebell' | 'cardio' | 'other'
/** wr váha a opakovania, bw vlastná váha (+ pridaná), as dopomoc, t čas, dt vzdialenosť a čas, wd váha a vzdialenosť */
export type Measure = 'wr' | 'bw' | 'as' | 't' | 'dt' | 'wd'
export interface Exercise {
  id: string; name: string; equipment: Equipment; category: string; primary: MuscleId[]; secondary: MuscleId[]
  measure: Measure; sides: 1 | 2; increment_kg: number; technique: string; mistakes: string[]; alternatives: string[]; custom?: boolean
}
export const EQUIPMENT: Record<Equipment, string> = { barbell: 'Veľká činka', dumbbell: 'Jednoručky', cable: 'Kladka', machine: 'Stroj', bodyweight: 'Vlastná váha', kettlebell: 'Kettlebell', cardio: 'Cardio', other: 'Iné' }
export const MEASURE: Record<Measure, string> = { wr: 'Váha a opakovania', bw: 'Opakovania s vlastnou váhou', as: 'Opakovania s dopomocou', t: 'Čas', dt: 'Vzdialenosť a čas', wd: 'Váha a vzdialenosť' }
export const BUILTIN = parseExercises(raw) as Exercise[]
