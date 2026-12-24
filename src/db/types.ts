/** base_at = verzia, ktorú naposledy potvrdil server. Podľa nej sa pozná úprava na dvoch zariadeniach. */
export interface Row { id: string; updated_at: string; deleted: boolean; dirty: 0 | 1; base_at?: string }
export interface Conflict { id: string; table: string; lost: Row; from: 'server' | 'device'; at: number }
export type SetType = 'warmup' | 'work' | 'drop' | 'failure' | 'backoff'
export type Sport = 'strength' | 'crossfit' | 'stairs' | 'swim' | 'run' | 'bike' | 'walk' | 'rest' | 'other'

export type Mode = 'hybrid' | 'hypertrophy' | 'strength' | 'competition' | 'recovery' | 'deload'
export interface Settings extends Row { theme: 'dark' | 'light'; sound: boolean; wake_lock: boolean; rest_s: number; volume_pct: number; mode: Mode; mode_until: string | null; indirect_pct: number; gym_id: string | null; focus: string; protein_g: number; photo_weeks: number }
export interface ExercisePref extends Row { increment_kg: number | null; note: string }
export interface CustomExercise extends Row { name: string; equipment: string; category: string; measure: string; sides: 1 | 2; increment_kg: number; technique: string; mistakes: string; alternatives: string }
export interface ExerciseMuscle extends Row { exercise_id: string; muscle_id: string; role: 'primary' | 'secondary' }
export interface Template extends Row { name: string; note: string; sort: number }
interface Prescription { exercise_id: string; position: number; sets: number; rep_min: number; rep_max: number; target_rir: number | null; rest_s: number; superset: boolean; note: string }
export interface TemplateExercise extends Row, Prescription { template_id: string }
export interface PlanDay extends Row { weekday: number; position: number; sport: Sport; title: string; template_id: string | null; optional: boolean }
export interface Session extends Row { template_id: string | null; sport: Sport; title: string; status: 'active' | 'done'; started_at: string; ended_at: string | null; note: string; gym_id: string | null; data: SportData }
export interface WorkoutExercise extends Row, Prescription { session_id: string; variant: string }
export interface WorkoutSet extends Row { workout_exercise_id: string; position: number; type: SetType; weight_kg: number | null; reps: number | null; rir: number | null; seconds: number | null; meters: number | null; done: boolean; done_at: string | null }
export interface Measurement extends Row { kind: string; value: number; measured_on: string }

/** Údaje podľa športu. Všetko je nepovinné: čo sa nezmeralo, tu nie je. */
export interface SportData {
  rpe?: number; muscles?: string[]; meters?: number
  wod_type?: 'amrap' | 'emom' | 'fortime' | 'rft' | 'strength' | 'oly' | 'custom'; wod?: string; time_s?: number; rounds?: number; reps?: number; load_kg?: number; rx?: boolean
  floors?: number; elevation_m?: number; result_s?: number; attempts?: number[]; rest_s?: number; gear_kg?: number; suit?: boolean; adp?: boolean; bottle?: string; steps?: 1 | 2
  pool_m?: number; stroke?: string; swim_goal?: 'easy' | 'hard'
  avg_hr?: number; max_hr?: number; hr_source?: 'optical' | 'strap' | 'unknown'
}
export interface MuscleTarget extends Row { min_sets: number; max_sets: number }
export interface Gym extends Row { name: string; equipment: string; bar_kg: number; plates: string; note: string }
export interface Checkin extends Row { sleep_h: number | null; sleep_q: number | null; energy: number | null; soreness: number | null; stress: number | null; motivation: number | null; resting_hr: number | null; hrv: number | null; pain: string; note: string }
export interface Nutrition extends Row { protein_g: number | null; water_ml: number | null; kcal: number | null }
export interface Goal extends Row { kind: 'weight' | 'reps' | 'test' | 'body' | 'plan' | 'custom'; title: string; ref_id: string; start_value: number | null; target: number | null; due_on: string | null; done_on: string | null; note: string }
export interface Event extends Row { title: string; held_on: string; place: string; discipline: 'stairs' | 'tfa' | 'crossfit' | 'swim' | 'run' | 'aos' | 'other'; floors: number | null; previous_s: number | null; goal_s: number | null; result_s: number | null; taper_days: number; note: string }
export interface Test extends Row { name: string; category: 'strength' | 'endurance' | 'aerobic' | 'power' | 'stairs' | 'swim' | 'aos'; unit: 'kg' | 'reps' | 's' | 'm' | 'cm'; better: 'higher' | 'lower'; target: number | null; note: string; sort: number }
export interface TestResult extends Row { test_id: string; value: number; measured_on: string; note: string }
export interface Experiment extends Row { title: string; hypothesis: string; a_name: string; b_name: string; start_on: string; split_on: string; end_on: string; exercises: string; note: string }

export type HrSource = 'optical' | 'strap' | 'unknown'
export interface Activity extends Row {
  source: 'garmin' | 'fit' | 'tcx' | 'gpx' | 'csv'; sport: Exclude<Sport, 'rest'>; name: string; started_at: string; duration_s: number; distance_m: number | null; ascent_m: number | null; floors: number | null
  avg_hr: number | null; max_hr: number | null; hr_source: HrSource; calories: number | null; te_aerobic: number | null; te_anaerobic: number | null; load: number | null
  data: { type?: string; zones?: number[]; moving_s?: number; pool_m?: number; lengths?: number; swolf?: number; strokes?: number; stroke?: string; speed?: number; steps?: number; manual?: boolean; hr?: [number, number][] }
  session_id: string | null; hidden: boolean
}
export interface WatchDay extends Row { resting_hr: number | null; sleep_s: number | null; deep_s: number | null; light_s: number | null; rem_s: number | null; awake_s: number | null; sleep_score: number | null; steps: number | null; floors: number | null; distance_m: number | null; calories: number | null; stress: number | null; hrv: number | null; hrv_status: string | null; bb_high: number | null; bb_low: number | null; vo2max: number | null }
export type Pose = 'front' | 'side' | 'back' | 'custom' | 'profile'
export interface Photo extends Row { pose: Pose; taken_on: string; weight_kg: number | null; width: number; height: number; bytes: number; note: string; uploaded: boolean }

/** Bežiaca pauza a ďalšie údaje iba pre toto zariadenie. */
export interface Rest { ends_at: number; total: number; we_id: string; rang?: boolean }
