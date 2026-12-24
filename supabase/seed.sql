-- Vygenerované skriptom scripts/seed-sql.mjs, neupravuj ručne. Dá sa spustiť opakovane.
insert into public.muscle_groups (id, name, side, sort) values ('cu','Horné prsia','front',0),('ch','Prsia','front',1),('df','Predné ramená','front',2),('ds','Bočné ramená','front',3),('dr','Zadné ramená','back',4),('bi','Biceps','front',5),('br','Brachialis','front',6),('tr','Triceps','back',7),('fo','Predlaktia','front',8),('tu','Horné trapézy','back',9),('tm','Stredné a spodné trapézy','back',10),('la','Latissimus','back',11),('mb','Stred chrbta','back',12),('lb','Spodný chrbát','back',13),('ab','Brucho','front',14),('qu','Kvadricepsy','front',15),('ha','Hamstringy','back',16),('gl','Sedacie svaly','back',17),('ca','Lýtka','back',18)
on conflict (id) do update set name = excluded.name, side = excluded.side, sort = excluded.sort;
create temporary table s as select string_to_array(l, '|') f from string_to_table($t$incline-db-press|Incline Dumbbell Press|dumbbell|push|wr|2|2|cu|df,tr
flat-db-press|Dumbbell Bench Press|dumbbell|push|wr|2|2|ch|df,tr
bench-press|Bench Press|barbell|push|wr|1|2.5|ch|df,tr
incline-bb-press|Incline Barbell Press|barbell|push|wr|1|2.5|cu|df,tr
decline-press|Decline Bench Press|barbell|push|wr|1|2.5|ch|tr,df
machine-chest-press|Machine Chest Press|machine|push|wr|1|2.5|ch|df,tr
incline-machine-press|Incline Machine Press|machine|push|wr|1|2.5|cu|df,tr
smith-incline-press|Smith Machine Incline Press|machine|push|wr|1|2.5|cu|df,tr
pec-deck|Pec Deck|machine|push|wr|1|2.5|ch|df
cable-fly|Cable Fly|cable|push|wr|2|1.25|ch|df
low-cable-fly|Low to High Cable Fly|cable|push|wr|2|1.25|cu|df
db-fly|Dumbbell Fly|dumbbell|push|wr|2|1|ch|df
push-up|Push-up|bodyweight|push|bw|1|2.5|ch|tr,df,ab
ring-push-up|Ring Push-up|bodyweight|push|bw|1|2.5|ch|tr,df,ab
dip|Dip|bodyweight|push|bw|1|2.5|ch|tr,df
assisted-dip|Assisted Dip Machine|machine|push|as|1|5|ch|tr,df
ohp|Overhead Press|barbell|push|wr|1|2.5|df|ds,tr,tu
push-press|Push Press|barbell|weightlifting|wr|1|2.5|df|tr,ds,qu,gl
seated-db-press|Seated Dumbbell Shoulder Press|dumbbell|push|wr|2|2|df|ds,tr
machine-shoulder-press|Machine Shoulder Press|machine|push|wr|1|2.5|df|ds,tr
arnold-press|Arnold Press|dumbbell|push|wr|2|2|df|ds,tr
cable-lateral-raise|Cable Lateral Raise|cable|push|wr|2|1.25|ds|tu
db-lateral-raise|Dumbbell Lateral Raise|dumbbell|push|wr|2|1|ds|tu
machine-lateral-raise|Machine Lateral Raise|machine|push|wr|1|2.5|ds|tu
front-raise|Front Raise|dumbbell|push|wr|2|1|df|ds
plate-front-raise|Plate Front Raise|other|push|wr|1|2.5|df|ds
reverse-pec-deck|Reverse Pec Deck|machine|pull|wr|1|2.5|dr|mb,tm
rear-delt-fly|Bent-over Rear Delt Fly|dumbbell|pull|wr|2|1|dr|mb,tm
cable-rear-fly|Cable Rear Delt Fly|cable|pull|wr|2|1.25|dr|mb
face-pull|Face Pull|cable|pull|wr|1|1.25|dr|mb,tm
band-pull-apart|Band Pull-apart|other|pull|bw|1|0|dr|mb
lat-pulldown|Lat Pulldown|cable|pull|wr|1|2.5|la|bi,br,mb,dr
neutral-pulldown|Neutral Grip Lat Pulldown|cable|pull|wr|1|2.5|la|bi,br,mb
single-arm-pulldown|Single Arm Lat Pulldown|cable|pull|wr|2|1.25|la|bi,br,mb
straight-arm-pulldown|Straight Arm Pulldown|cable|pull|wr|1|1.25|la|tr,ab
db-pullover|Dumbbell Pullover|dumbbell|pull|wr|1|2|la|ch,tr
pull-up|Pull-up|bodyweight|pull|bw|1|2.5|la|bi,br,mb,fo
chin-up|Chin-up|bodyweight|pull|bw|1|2.5|la|bi,br,mb
assisted-pull-up|Assisted Pull-up Machine|machine|pull|as|1|5|la|bi,br,mb
kipping-pull-up|Kipping Pull-up|bodyweight|gymnastics|bw|1|0|la|bi,br,ab,fo
chest-to-bar|Chest-to-Bar Pull-up|bodyweight|gymnastics|bw|1|0|la|bi,br,mb,fo
bar-muscle-up|Bar Muscle-up|bodyweight|gymnastics|bw|1|0|la|ch,tr,bi,br,ab
ring-row|Ring Row|bodyweight|pull|bw|1|0|mb|la,tm,bi,br,dr
inverted-row|Inverted Row|bodyweight|pull|bw|1|2.5|mb|la,tm,bi,br,dr
chest-supported-row|Chest-Supported Row|machine|pull|wr|1|2.5|mb|la,tm,bi,br,dr
chest-supported-db-row|Chest-Supported Dumbbell Row|dumbbell|pull|wr|2|2|mb|la,tm,bi,br,dr
seated-cable-row|Seated Cable Row|cable|pull|wr|1|2.5|mb|la,tm,bi,br,dr
db-row|One Arm Dumbbell Row|dumbbell|pull|wr|2|2|la|mb,bi,br,dr
bb-row|Barbell Row|barbell|pull|wr|1|2.5|mb|la,tm,bi,br,lb,dr
pendlay-row|Pendlay Row|barbell|pull|wr|1|2.5|mb|la,tm,bi,br,lb
t-bar-row|T-Bar Row|machine|pull|wr|1|2.5|mb|la,tm,bi,br,lb
shrug|Dumbbell Shrug|dumbbell|pull|wr|2|2|tu|fo
bb-shrug|Barbell Shrug|barbell|pull|wr|1|5|tu|fo
upright-row|Upright Row|cable|pull|wr|1|2.5|ds|tu,bi
incline-db-curl|Incline Dumbbell Curl|dumbbell|arms|wr|2|1|bi|br,fo
preacher-curl|Preacher Curl|machine|arms|wr|1|1.25|bi|br,fo
hammer-curl|Hammer Curl|dumbbell|arms|wr|2|1|br,bi|fo
rope-hammer-curl|Rope Hammer Curl|cable|arms|wr|1|1.25|br,bi|fo
db-curl|Dumbbell Curl|dumbbell|arms|wr|2|1|bi|br,fo
ez-curl|EZ Bar Curl|barbell|arms|wr|1|2.5|bi|br,fo
cable-curl|Cable Curl|cable|arms|wr|1|1.25|bi|br,fo
concentration-curl|Concentration Curl|dumbbell|arms|wr|2|1|bi|br,fo
triceps-pushdown|Triceps Pushdown|cable|arms|wr|1|1.25|tr|
overhead-cable-ext|Overhead Cable Triceps Extension|cable|arms|wr|1|1.25|tr|
db-overhead-ext|Dumbbell Overhead Extension|dumbbell|arms|wr|1|2|tr|
skullcrusher|Skullcrusher|barbell|arms|wr|1|2.5|tr|
close-grip-bench|Close Grip Bench Press|barbell|push|wr|1|2.5|tr|ch,df
cable-kickback|Cable Triceps Kickback|cable|arms|wr|2|1.25|tr|
wrist-curl|Wrist Curl|dumbbell|arms|wr|2|1|fo|
reverse-wrist-curl|Reverse Wrist Curl|dumbbell|arms|wr|2|1|fo|
reverse-curl|Reverse Curl|barbell|arms|wr|1|2.5|fo,br|bi
dead-hang|Dead Hang|bodyweight|grip|t|1|0|fo|la
farmer-carry|Farmer Carry|dumbbell|carry|wd|2|2|fo|tu,ab,gl
sandbag-carry|Sandbag Carry|other|carry|wd|1|5|ab|gl,qu,tu,fo
cable-crunch|Cable Crunch|cable|core|wr|1|2.5|ab|
machine-crunch|Machine Crunch|machine|core|wr|1|2.5|ab|
hanging-leg-raise|Hanging Leg Raise|bodyweight|core|bw|1|0|ab|fo
knee-raise|Hanging Knee Raise|bodyweight|core|bw|1|0|ab|fo
toes-to-bar|Toes-to-Bar|bodyweight|gymnastics|bw|1|0|ab|la,fo
plank|Plank|bodyweight|core|t|1|0|ab|gl
side-plank|Side Plank|bodyweight|core|t|1|0|ab|gl
dead-bug|Dead Bug|bodyweight|core|bw|1|0|ab|
ghd-situp|GHD Sit-up|machine|core|bw|1|0|ab|qu
sit-up|Sit-up|bodyweight|core|bw|1|0|ab|
russian-twist|Russian Twist|bodyweight|core|bw|1|2.5|ab|
cable-woodchop|Cable Woodchop|cable|core|wr|2|1.25|ab|
pallof-press|Pallof Press|cable|core|wr|2|1.25|ab|
back-squat|Back Squat|barbell|legs|wr|1|2.5|qu|gl,ha,lb
front-squat|Front Squat|barbell|legs|wr|1|2.5|qu|gl,ab
goblet-squat|Goblet Squat|kettlebell|legs|wr|1|4|qu|gl,ab
overhead-squat|Overhead Squat|barbell|weightlifting|wr|1|2.5|qu|gl,df,ab
leg-press|Leg Press|machine|legs|wr|1|5|qu|gl,ha
hack-squat|Hack Squat|machine|legs|wr|1|5|qu|gl
leg-extension|Leg Extension|machine|legs|wr|1|2.5|qu|
bulgarian-split-squat|Bulgarian Split Squat|dumbbell|legs|wr|2|2|qu|gl,ha
lunge|Walking Lunge|dumbbell|legs|wr|2|2|qu|gl,ha
step-up|Step-up|dumbbell|legs|wr|2|2|qu|gl,ha
deadlift|Deadlift|barbell|legs|wr|1|5|gl|ha,lb,mb,fo
sumo-deadlift|Sumo Deadlift|barbell|legs|wr|1|5|gl|qu,ha,lb,fo
trap-bar-deadlift|Trap Bar Deadlift|barbell|legs|wr|1|5|gl|qu,ha,lb,fo
rdl|Romanian Deadlift|barbell|legs|wr|1|2.5|ha|gl,lb
good-morning|Good Morning|barbell|legs|wr|1|2.5|ha|gl,lb
lying-leg-curl|Lying Leg Curl|machine|legs|wr|1|2.5|ha|ca
seated-leg-curl|Seated Leg Curl|machine|legs|wr|1|2.5|ha|ca
nordic-curl|Nordic Curl|bodyweight|legs|bw|1|0|ha|gl
hip-thrust|Hip Thrust|barbell|legs|wr|1|5|gl|ha
glute-bridge|Glute Bridge|bodyweight|legs|bw|1|5|gl|ha
back-extension|Back Extension|bodyweight|legs|bw|1|2.5|lb|gl,ha
standing-calf-raise|Standing Calf Raise|machine|legs|wr|1|5|ca|
seated-calf-raise|Seated Calf Raise|machine|legs|wr|1|2.5|ca|
snatch|Snatch|barbell|weightlifting|wr|1|2.5|gl|qu,tu,df,ha,lb
power-snatch|Power Snatch|barbell|weightlifting|wr|1|2.5|gl|tu,df,qu,ha
clean|Clean|barbell|weightlifting|wr|1|2.5|gl|qu,tu,ha,lb
power-clean|Power Clean|barbell|weightlifting|wr|1|2.5|gl|tu,qu,ha,lb
clean-and-jerk|Clean and Jerk|barbell|weightlifting|wr|1|2.5|gl|qu,df,tr,tu
push-jerk|Push Jerk|barbell|weightlifting|wr|1|2.5|df|qu,tr,gl
thruster|Thruster|barbell|weightlifting|wr|1|2.5|qu|df,gl,tr
db-snatch|Dumbbell Snatch|dumbbell|weightlifting|wr|1|2.5|gl|df,tu,qu
wall-ball|Wall Ball|other|metcon|wr|1|1|qu|df,gl,tr
kb-swing|Kettlebell Swing|kettlebell|metcon|wr|1|4|gl|ha,lb,df
turkish-get-up|Turkish Get-up|kettlebell|core|wr|2|4|ab|df,gl
burpee|Burpee|bodyweight|metcon|bw|1|0|ch|qu,ab,df
box-jump|Box Jump|bodyweight|metcon|bw|1|0|qu|gl,ca
double-under|Double Under|bodyweight|metcon|bw|1|0|ca|fo
handstand-push-up|Handstand Push-up|bodyweight|gymnastics|bw|1|0|df|tr,ds,tu
rope-climb|Rope Climb|bodyweight|gymnastics|bw|1|0|la|bi,br,fo,ab
sled-push|Sled Push|other|metcon|wd|1|5|qu|gl,ca
row-erg|Row Erg|cardio|cardio|dt|1|0|mb|la,qu,ha
ski-erg|Ski Erg|cardio|cardio|dt|1|0|la|tr,ab
assault-bike|Assault Bike|cardio|cardio|dt|1|0|qu|df,ha
run|Beh|cardio|cardio|dt|1|0|qu|ha,ca,gl
stairs|Beh do schodov|cardio|cardio|dt|1|0|qu|gl,ca$t$, E'\n') l;
insert into public.exercises (id, name, equipment, category, measure, sides, increment_kg) select f[1], f[2], f[3], f[4], f[5], f[6]::smallint, f[7]::numeric from s
on conflict (id) do update set name = excluded.name, equipment = excluded.equipment, category = excluded.category, measure = excluded.measure, sides = excluded.sides, increment_kg = excluded.increment_kg where exercises.user_id is null;
delete from public.exercise_muscles where user_id is null;
insert into public.exercise_muscles (id, exercise_id, muscle_id, role) select f[1] || ':' || m, f[1], m, 'primary' from s, string_to_table(f[8], ',') m where m <> ''
union all select f[1] || ':' || m, f[1], m, 'secondary' from s, string_to_table(f[9], ',') m where m <> '';
drop table s;
