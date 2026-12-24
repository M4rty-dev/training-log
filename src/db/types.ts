/** base_at = verzia, ktorú naposledy potvrdil server. Podľa nej sa pozná úprava na dvoch zariadeniach. */
export interface Row { id: string; updated_at: string; deleted: boolean; dirty: 0 | 1; base_at?: string }
export interface Conflict { id: string; table: string; lost: Row; from: 'server' | 'device'; at: number }
export type SetType = 'warmup' | 'work' | 'drop' | 'failure' | 'backoff'
export type Sport = 'strength' | 'crossfit' | 'stairs' | 'swim' | 'run' | 'bike' | 'walk' | 'rest' | 'other'

export interface Settings extends Row { theme: 'dark' | 'light'; sound: boolean; wake_lock: boolean; rest_s: number; volume_pct: number }
export interface ExercisePref extends Row { increment_kg: number | null; note: string }
export interface CustomExercise extends Row { name: string; equipment: string; category: string; measure: string; sides: 1 | 2; increment_kg: number; technique: string; mistakes: string; alternatives: string }
export interface ExerciseMuscle extends Row { exercise_id: string; muscle_id: string; role: 'primary' | 'secondary' }
export interface Template extends Row { name: string; note: string; sort: number }
interface Prescription { exercise_id: string; position: number; sets: number; rep_min: number; rep_max: number; target_rir: number | null; rest_s: number; superset: boolean; note: string }
export interface TemplateExercise extends Row, Prescription { template_id: string }
export interface PlanDay extends Row { weekday: number; position: number; sport: Sport; title: string; template_id: string | null; optional: boolean }
export interface Session extends Row { template_id: string | null; sport: Sport; title: string; status: 'active' | 'done'; started_at: string; ended_at: string | null; note: string }
export interface WorkoutExercise extends Row, Prescription { session_id: string }
export interface WorkoutSet extends Row { workout_exercise_id: string; position: number; type: SetType; weight_kg: number | null; reps: number | null; rir: number | null; seconds: number | null; meters: number | null; done: boolean; done_at: string | null }
export interface Measurement extends Row { kind: string; value: number; measured_on: string }

/** Bežiaca pauza a ďalšie údaje iba pre toto zariadenie. */
export interface Rest { ends_at: number; total: number; we_id: string; rang?: boolean }
