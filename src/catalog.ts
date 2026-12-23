import type { Equipment, Exercise, Measure, Muscle } from './types';

// nazwa | nazwa angielska (jak w Hevy) | sprzęt | partia | pomocnicze | pomiar | inne nazwy
// Partie pomocnicze mają mnożnik: jaka część serii się na nie liczy (0.25, 0.5 albo 0.75).
// Skąd liczby: docs/superpowers/specs/2026-12-23-mnozniki-partii.md
const BASE = `
Wyciskanie sztangi leżąc|Bench Press (Barbell)|barbell|chest|triceps:0.5,frontDelts:0.5
Wyciskanie hantli leżąc|Bench Press (Dumbbell)|dumbbell|chest|triceps:0.5,frontDelts:0.5
Wyciskanie na suwnicy Smitha leżąc|Bench Press (Smith Machine)|smith|chest|triceps:0.5,frontDelts:0.5
Wyciskanie wąskim chwytem|Bench Press - Close Grip (Barbell)|barbell|triceps|chest:0.75,frontDelts:0.5
Wyciskanie sztangi na skosie dodatnim|Incline Bench Press (Barbell)|barbell|chest|frontDelts:0.75,triceps:0.5
Wyciskanie hantli na skosie dodatnim|Incline Bench Press (Dumbbell)|dumbbell|chest|frontDelts:0.75,triceps:0.5
Wyciskanie na suwnicy Smitha na skosie dodatnim|Incline Bench Press (Smith Machine)|smith|chest|frontDelts:0.75,triceps:0.5
Wyciskanie sztangi na skosie ujemnym|Decline Bench Press (Barbell)|barbell|chest|triceps:0.5,frontDelts:0.25
Wyciskanie na maszynie siedząc|Chest Press (Machine)|machine|chest|triceps:0.5,frontDelts:0.5||Seated Chest Press (Machine);Iso-Lateral Chest Press (Machine)
Wyciskanie na maszynie na skosie dodatnim|Incline Chest Press (Machine)|machine|chest|frontDelts:0.75,triceps:0.5
Rozpiętki na maszynie|Chest Fly (Machine)|machine|chest|frontDelts:0.5||Butterfly (Pec Deck);Pec Deck
Rozpiętki z hantlami|Chest Fly (Dumbbell)|dumbbell|chest|frontDelts:0.25
Rozpiętki z hantlami na skosie dodatnim|Incline Chest Fly (Dumbbell)|dumbbell|chest|frontDelts:0.5
Rozpiętki na wyciągu|Cable Fly Crossovers|cable|chest|frontDelts:0.25||Chest Fly (Cable);Seated Chest Flys (Cable)
Rozpiętki na wyciągu od dołu|Low Cable Fly Crossovers|cable|chest|frontDelts:0.5
Dipy|Chest Dip|bodyweight|chest|triceps:0.75,frontDelts:0.5|bw_added|Chest Dip (Weighted);Dip
Dipy na triceps|Triceps Dip|bodyweight|triceps|chest:0.5,frontDelts:0.5|bw_added|Triceps Dip (Weighted)
Dipy ze wspomaganiem|Chest Dip (Assisted)|machine|chest|triceps:0.75,frontDelts:0.5|bw_assisted|Triceps Dip (Assisted)
Dipy na maszynie|Seated Dip Machine|machine|triceps|chest:0.5,frontDelts:0.25
Pompki|Push Up|bodyweight|chest|triceps:0.5,frontDelts:0.5,abs:0.25|bw_added|Push Up (Weighted)
Wyciskanie żołnierskie|Overhead Press (Barbell)|barbell|frontDelts|sideDelts:0.75,triceps:0.5,traps:0.25,chest:0.25||Standing Military Press (Barbell);Seated Overhead Press (Barbell)
Wyciskanie hantli nad głowę|Shoulder Press (Dumbbell)|dumbbell|frontDelts|sideDelts:0.75,triceps:0.5,traps:0.25,chest:0.25||Overhead Press (Dumbbell)
Wyciskanie nad głowę na maszynie|Shoulder Press (Machine Plates)|machine|frontDelts|sideDelts:0.5,triceps:0.5,traps:0.25,chest:0.25||Seated Shoulder Press (Machine);Shoulder Press (Machine)
Wyciskanie nad głowę na suwnicy Smitha|Overhead Press (Smith Machine)|smith|frontDelts|sideDelts:0.5,triceps:0.5,traps:0.25,chest:0.25
Arnoldki|Arnold Press (Dumbbell)|dumbbell|frontDelts|sideDelts:0.75,triceps:0.5,traps:0.25,chest:0.25
Wznosy hantli bokiem|Lateral Raise (Dumbbell)|dumbbell|sideDelts|traps:0.25,frontDelts:0.25
Wznosy bokiem na wyciągu|Lateral Raise (Cable)|cable|sideDelts|traps:0.25,frontDelts:0.25||Single Arm Lateral Raise (Cable)
Wznosy bokiem na maszynie|Lateral Raise (Machine)|machine|sideDelts|traps:0.25,frontDelts:0.25
Wznosy hantli przodem|Front Raise (Dumbbell)|dumbbell|frontDelts|sideDelts:0.25,chest:0.25
Wznosy przodem na wyciągu|Front Raise (Cable)|cable|frontDelts|sideDelts:0.25,chest:0.25
Podciąganie sztangi wzdłuż tułowia|Upright Row (Barbell)|barbell|sideDelts|traps:0.5,frontDelts:0.25,biceps:0.25
Odwrotne rozpiętki na maszynie|Rear Delt Reverse Fly (Machine)|machine|rearDelts|upperBack:0.5,sideDelts:0.25
Odwrotne rozpiętki z hantlami|Rear Delt Reverse Fly (Dumbbell)|dumbbell|rearDelts|upperBack:0.5,sideDelts:0.25
Odwrotne rozpiętki na wyciągu|Rear Delt Reverse Fly (Cable)|cable|rearDelts|upperBack:0.5,sideDelts:0.25
Przyciąganie liny do twarzy|Face Pull|cable|rearDelts|upperBack:0.5,sideDelts:0.25
Podciąganie nachwytem|Pull Up|bodyweight|lats|biceps:0.75,upperBack:0.5,rearDelts:0.25,forearms:0.25|bw_added|Pull Up (Weighted);Wide Pull Up
Podciąganie podchwytem|Chin Up|bodyweight|lats|biceps:0.75,upperBack:0.5,rearDelts:0.25,chest:0.25,forearms:0.25|bw_added|Chin Up (Weighted)
Podciąganie ze wspomaganiem|Pull Up (Assisted)|machine|lats|biceps:0.75,upperBack:0.5,rearDelts:0.25,forearms:0.25|bw_assisted|Chin Up (Assisted)
Ściąganie drążka wyciągu górnego|Lat Pulldown (Cable)|cable|lats|biceps:0.75,upperBack:0.5,rearDelts:0.25,forearms:0.25||Lat Pulldown - Wide Grip (Cable)
Ściąganie drążka wąskim chwytem|Lat Pulldown - Close Grip (Cable)|cable|lats|biceps:0.75,upperBack:0.5,rearDelts:0.25,forearms:0.25
Ściąganie na maszynie|Lat Pulldown (Machine)|machine|lats|biceps:0.75,upperBack:0.5,rearDelts:0.25,forearms:0.25||Iso-Lateral Lat Pulldown (Machine)
Ściąganie prostymi rękami|Straight Arm Lat Pulldown (Cable)|cable|lats|triceps:0.25
Pullover na maszynie|Pullover (Machine)|machine|lats|chest:0.25,triceps:0.25
Pullover z hantlem|Pullover (Dumbbell)|dumbbell|lats|chest:0.75,triceps:0.5
Wiosłowanie sztangą|Bent Over Row (Barbell)|barbell|upperBack|lats:0.75,biceps:0.5,rearDelts:0.5,lowerBack:0.5,forearms:0.25
Wiosłowanie Pendlaya|Pendlay Row (Barbell)|barbell|upperBack|lats:0.75,biceps:0.5,rearDelts:0.5,lowerBack:0.5,forearms:0.25
Wiosłowanie hantlem|Dumbbell Row|dumbbell|lats|upperBack:0.75,biceps:0.5,rearDelts:0.5,forearms:0.25||Bent Over Row (Dumbbell)
Wiosłowanie hantlami w podporze na ławce|Chest Supported Incline Row (Dumbbell)|dumbbell|upperBack|lats:0.5,biceps:0.5,rearDelts:0.5,forearms:0.25
Wiosłowanie na wyciągu siedząc|Seated Cable Row - V Grip (Cable)|cable|upperBack|lats:0.75,biceps:0.5,rearDelts:0.25,forearms:0.25,lowerBack:0.25||Seated Row (Cable)
Wiosłowanie na wyciągu szerokim chwytem|Seated Cable Row - Bar Wide Grip|cable|upperBack|lats:0.5,biceps:0.5,rearDelts:0.5,forearms:0.25,lowerBack:0.25
Wiosłowanie na maszynie|Seated Row (Machine)|machine|upperBack|lats:0.5,biceps:0.5,rearDelts:0.5,forearms:0.25||Iso-Lateral Row (Machine);Iso-Lateral High Row (Machine);Iso-Lateral Low Row
Wiosłowanie półsztangą|T Bar Row|barbell|upperBack|lats:0.75,biceps:0.5,rearDelts:0.5,lowerBack:0.5,forearms:0.25
Wiosłowanie odwrócone|Inverted Row|bodyweight|upperBack|lats:0.75,biceps:0.5,rearDelts:0.5,forearms:0.25|bw_added
Szrugsy ze sztangą|Shrug (Barbell)|barbell|traps|upperBack:0.25,forearms:0.25
Szrugsy z hantlami|Shrug (Dumbbell)|dumbbell|traps|upperBack:0.25,forearms:0.25
Szrugsy na maszynie|Shrug (Machine)|machine|traps|upperBack:0.25,forearms:0.25||Shrug (Smith Machine)
Szrugsy na wyciągu|Shrug (Cable)|cable|traps|upperBack:0.25,forearms:0.25
Martwy ciąg|Deadlift (Barbell)|barbell|glutes|lowerBack:0.75,hamstrings:0.5,quads:0.5,traps:0.5,adductors:0.25,upperBack:0.25,forearms:0.25
Martwy ciąg sumo|Sumo Deadlift|barbell|glutes|quads:0.5,adductors:0.5,lowerBack:0.5,hamstrings:0.25,traps:0.25,forearms:0.25
Martwy ciąg z trap barem|Deadlift (Trap bar)|barbell|quads|glutes:0.75,lowerBack:0.5,hamstrings:0.5,traps:0.5,forearms:0.25
Martwy ciąg ze stojaków|Rack Pull|barbell|lowerBack|glutes:0.75,hamstrings:0.5,traps:0.5,upperBack:0.25,forearms:0.25
Rumuński martwy ciąg|Romanian Deadlift (Barbell)|barbell|hamstrings|glutes:0.75,lowerBack:0.5,adductors:0.25,forearms:0.25
Rumuński martwy ciąg z hantlami|Romanian Deadlift (Dumbbell)|dumbbell|hamstrings|glutes:0.75,lowerBack:0.5,adductors:0.25,forearms:0.25
Martwy ciąg na prostych nogach|Straight Leg Deadlift|barbell|hamstrings|glutes:0.75,lowerBack:0.5,adductors:0.25,forearms:0.25
Dzień dobry|Good Morning (Barbell)|barbell|hamstrings|glutes:0.75,lowerBack:0.5,adductors:0.25
Prostowanie grzbietu na ławce rzymskiej|Back Extension (Hyperextension)|bodyweight|lowerBack|glutes:0.5,hamstrings:0.5|bw_added|Back Extension (Weighted Hyperextension)
Prostowanie grzbietu na maszynie|Back Extension (Machine)|machine|lowerBack|glutes:0.25
Przysiad ze sztangą|Squat (Barbell)|barbell|quads|glutes:0.75,adductors:0.5,lowerBack:0.25||Full Squat
Przysiad przedni|Front Squat|barbell|quads|glutes:0.5,adductors:0.5,lowerBack:0.25
Przysiad na suwnicy Smitha|Squat (Smith Machine)|smith|quads|glutes:0.75,adductors:0.5
Hack przysiad|Hack Squat (Machine)|machine|quads|glutes:0.5,adductors:0.5||Hack Squat
Pendulum squat|Pendulum Squat (Machine)|machine|quads|glutes:0.5,adductors:0.5
Belt squat|Belt Squat (Machine)|machine|quads|glutes:0.75,adductors:0.5
Przysiad goblet|Goblet Squat|dumbbell|quads|glutes:0.5,adductors:0.5
Przysiad bułgarski|Bulgarian Split Squat|dumbbell|quads|glutes:0.75,adductors:0.5,hamstrings:0.25,abductors:0.25
Wypychanie nogami na suwnicy|Leg Press (Machine)|machine|quads|glutes:0.75,adductors:0.5||Leg Press Horizontal (Machine)
Wypychanie jedną nogą na suwnicy|Single Leg Press (Machine)|machine|quads|glutes:0.75,adductors:0.5
Wykroki z hantlami|Lunge (Dumbbell)|dumbbell|quads|glutes:0.75,adductors:0.5,hamstrings:0.25,abductors:0.25||Walking Lunge (Dumbbell);Walking Lunge
Zakroki|Reverse Lunge (Dumbbell)|dumbbell|glutes|quads:0.75,adductors:0.5,hamstrings:0.25,abductors:0.25
Wejścia na skrzynię|Dumbbell Step Up|dumbbell|quads|glutes:0.75,abductors:0.25,hamstrings:0.25||Step Up
Prostowanie nóg na maszynie|Leg Extension (Machine)|machine|quads
Prostowanie jednej nogi na maszynie|Single Leg Extensions|machine|quads
Uginanie nóg siedząc|Seated Leg Curl (Machine)|machine|hamstrings|calves:0.25
Uginanie nóg leżąc|Lying Leg Curl (Machine)|machine|hamstrings|calves:0.25
Uginanie nóg stojąc|Standing Leg Curls|machine|hamstrings|calves:0.25
Nordic curl|Nordic Hamstrings Curls|bodyweight|hamstrings|calves:0.25|bw_added
Hip thrust ze sztangą|Hip Thrust (Barbell)|barbell|glutes|hamstrings:0.25,quads:0.25,adductors:0.25
Hip thrust na maszynie|Hip Thrust (Machine)|machine|glutes|hamstrings:0.25,quads:0.25,adductors:0.25
Mostek biodrowy|Glute Bridge|bodyweight|glutes|hamstrings:0.25|bw_added
Odwodzenie nogi w tył na wyciągu|Glute Kickback (Cable)|cable|glutes|hamstrings:0.25||Cable Glute Kickback
Odwodzenie nogi w tył na maszynie|Glute Kickback (Machine)|machine|glutes|hamstrings:0.25
Przywodzenie nóg na maszynie|Hip Adduction (Machine)|machine|adductors
Odwodzenie nóg na maszynie|Hip Abduction (Machine)|machine|abductors|glutes:0.5
Wspięcia na palce stojąc na maszynie|Standing Calf Raise (Machine)|machine|calves|||Standing Calf Raise;Standing Calf Raise (Smith)
Wspięcia na palce siedząc|Seated Calf Raise|machine|calves
Wspięcia na palce na suwnicy|Calf Press (Machine)|machine|calves|||Calf Extension (Machine)
Wspięcia na jednej nodze|Single Leg Standing Calf Raise|bodyweight|calves||bw_added|Single Leg Standing Calf Raise (Dumbbell)
Uginanie ramion ze sztangą|Bicep Curl (Barbell)|barbell|biceps|forearms:0.25
Uginanie ramion ze sztangą łamaną|EZ Bar Biceps Curl|barbell|biceps|forearms:0.25
Uginanie ramion z hantlami|Bicep Curl (Dumbbell)|dumbbell|biceps|forearms:0.25
Uginanie ramion na wyciągu|Bicep Curl (Cable)|cable|biceps|forearms:0.25
Uginanie ramion na maszynie|Bicep Curl (Machine)|machine|biceps|forearms:0.25
Uginanie na modlitewniku ze sztangą|Preacher Curl (Barbell)|barbell|biceps|forearms:0.25
Uginanie na modlitewniku z hantlem|Preacher Curl (Dumbbell)|dumbbell|biceps|forearms:0.25
Uginanie na modlitewniku na maszynie|Preacher Curl (Machine)|machine|biceps|forearms:0.25
Uginanie młotkowe|Hammer Curl (Dumbbell)|dumbbell|biceps|forearms:0.5
Uginanie młotkowe na wyciągu|Hammer Curl (Cable)|cable|biceps|forearms:0.5||Cable Hammer Curl;Rope Cable Curl
Uginanie na ławce skośnej|Seated Incline Curl (Dumbbell)|dumbbell|biceps|forearms:0.25
Uginanie w podporze o udo|Concentration Curl|dumbbell|biceps|forearms:0.25
Spider curl|Spider Curl (Dumbbell)|dumbbell|biceps|forearms:0.25||Spider Curl (Barbell)
Prostowanie ramion na wyciągu|Triceps Pushdown|cable|triceps
Prostowanie ramion na wyciągu z liną|Triceps Rope Pushdown|cable|triceps
Prostowanie jednej ręki na wyciągu|Single Arm Triceps Pushdown (Cable)|cable|triceps
Prostowanie ramion zza głowy na wyciągu|Overhead Triceps Extension (Cable)|cable|triceps
Prostowanie ramion zza głowy z hantlem|Triceps Extension (Dumbbell)|dumbbell|triceps
Prostowanie ramion na maszynie|Triceps Extension (Machine)|machine|triceps
Wyciskanie francuskie|Skullcrusher (Barbell)|barbell|triceps
Wyciskanie francuskie z hantlami|Skullcrusher (Dumbbell)|dumbbell|triceps
Odwodzenie ręki w tył na triceps|Triceps Kickback (Cable)|cable|triceps|rearDelts:0.25||Triceps Kickback (Dumbbell)
Uginanie nadgarstków|Behind the Back Bicep Wrist Curl (Barbell)|barbell|forearms|||Seated Palms Up Wrist Curl
Prostowanie nadgarstków|Seated Wrist Extension (Barbell)|barbell|forearms
Uginanie nachwytem|Reverse Curl (Barbell)|barbell|forearms|biceps:0.5||Reverse Curl (Dumbbell);Reverse Curl (Cable)
Zwis na drążku|Dead Hang|bodyweight|forearms|lats:0.25|time
Spacer farmera|Farmers Walk|dumbbell|forearms|traps:0.5,abs:0.25|time
Brzuszki|Crunch|bodyweight|abs||bw_added|Crunch (Weighted)
Brzuszki na wyciągu|Cable Crunch|cable|abs
Brzuszki na maszynie|Crunch (Machine)|machine|abs
Brzuszki na ławce skośnej|Decline Crunch|bodyweight|abs|hipFlexors:0.5|bw_added|Decline Crunch (Weighted)
Unoszenie nóg w zwisie|Hanging Leg Raise|bodyweight|abs|hipFlexors:0.75,forearms:0.25|bw_added
Unoszenie kolan w zwisie|Hanging Knee Raise|bodyweight|abs|hipFlexors:0.75,forearms:0.25|bw_added
Deska|Plank|bodyweight|abs||time
Kółko do brzucha|Ab Wheel|other|abs|lats:0.25|reps
Russian twist|Russian Twist (Bodyweight)|bodyweight|abs|hipFlexors:0.25|bw_added|Russian Twist (Weighted)
Zginanie szyi z obciążeniem|Lying Neck Curls (Weighted)|other|traps|||Lying Neck Curls
Prostowanie szyi z obciążeniem|Lying Neck Extension (Weighted)|other|traps
`;

// Ćwiczenia popularne w społeczności science-based lifting (SBL).
const SBL = `
Kelso shrug na wyciągu|Kelso Shrug (Cable)|cable|upperBack|traps:0.25,forearms:0.25
Kelso shrug z hantlami w podporze|Kelso Shrug (Dumbbell)|dumbbell|upperBack|traps:0.25,forearms:0.25||Chest Supported Shrug
Kelso shrug na maszynie do wiosłowania|Kelso Shrug (Machine)|machine|upperBack|traps:0.25,forearms:0.25
Keenan flap w płaszczyźnie czołowej|Keenan Flap (Frontal)|cable|lats|upperBack:0.25||Keenan Flaps;Cuffed Cable Frontal Adduction
Keenan flap w płaszczyźnie strzałkowej|Keenan Flap (Sagittal)|cable|lats|rearDelts:0.25||Cuffed Lat Pullover
Lat pull-around po skosie|Cross-Body Lat Pull-Around|cable|lats|upperBack:0.25,rearDelts:0.25||Lat Pull-Around
Lat prayer|Lat Prayer|cable|lats|triceps:0.25
Ściąganie jednorącz w płaszczyźnie czołowej|Single Arm Frontal Plane Pulldown|cable|lats|biceps:0.5,upperBack:0.25,forearms:0.25||Single Arm Lat Pulldown
Wiosłowanie na najszerszy, łokieć przy tułowiu|Sagittal Plane Lat Row|cable|lats|upperBack:0.5,biceps:0.5,rearDelts:0.25,forearms:0.25||Single Arm Lat Row
Wiosłowanie na górny grzbiet w podporze|Upper Back Row (Chest Supported Machine)|machine|upperBack|lats:0.5,biceps:0.5,rearDelts:0.5,forearms:0.25||Upper Back Row
Katana extension|Katana Extension|cable|triceps|||Cross Cable Overhead Triceps Extension
Prostowanie ramion na skrzyżowanych linkach|Cross Cable Triceps Pushdown|cable|triceps|||Crossbody Triceps Extension
Prostowanie jednorącz z mankietem|Cuffed Single Arm Triceps Extension|cable|triceps
JM press|JM Press (Barbell)|barbell|triceps|chest:0.25,frontDelts:0.25
JM press na suwnicy Smitha|JM Press (Smith Machine)|smith|triceps|chest:0.25,frontDelts:0.25
Bayesian curl|Bayesian Curl (Cable)|cable|biceps|forearms:0.25||Behind the Back Curl (Cable);Behind the Back Cable Curl
Młotki na modlitewniku|Preacher Hammer Curl (Dumbbell)|dumbbell|biceps|forearms:0.5
Modlitewnik jednorącz na wyciągu|Single Arm Preacher Curl (Cable)|cable|biceps|forearms:0.25
Wznosy bokiem z mankietem na wyciągu|Cuffed Lateral Raise (Cable)|cable|sideDelts|traps:0.25,frontDelts:0.25
Wznosy bokiem w leżeniu na skosie|Lying Incline Lateral Raise (Dumbbell)|dumbbell|sideDelts|rearDelts:0.25,traps:0.25
Wznosy bokiem w pełnym zakresie|Super ROM Lateral Raise|dumbbell|sideDelts|traps:0.5,frontDelts:0.25
Lu raise|Lu Raise|dumbbell|sideDelts|traps:0.5,frontDelts:0.25
Y-raise na wyciągu|Y Raise (Cable)|cable|sideDelts|traps:0.25,frontDelts:0.25,upperBack:0.25
Odwrotne rozpiętki z mankietem na wyciągu|Cuffed Rear Delt Fly (Cable)|cable|rearDelts|upperBack:0.25,sideDelts:0.25
Odwrotne rozpiętki jednorącz bokiem na maszynie|Single Arm Reverse Pec Deck|machine|rearDelts|upperBack:0.5,sideDelts:0.25
Rozpiętki z mankietem na wyciągu|Cuffed Chest Fly (Cable)|cable|chest|frontDelts:0.25
Wyciskanie jednorącz na wyciągu na dół klatki|Costal Press (Cable)|cable|chest|triceps:0.25,frontDelts:0.25
Wyciskanie jednorącz na wyciągu na górę klatki|Clavicular Press (Cable)|cable|chest|frontDelts:0.5,triceps:0.25
Larsen press|Larsen Press (Barbell)|barbell|chest|triceps:0.5,frontDelts:0.5
Pompki z deficytu|Deficit Push Up|bodyweight|chest|triceps:0.5,frontDelts:0.5,abs:0.25|bw_added
Rumuński martwy ciąg B-stance|B-Stance Romanian Deadlift|dumbbell|hamstrings|glutes:0.75,lowerBack:0.25,adductors:0.25,forearms:0.25
Martwy ciąg na prostych nogach na suwnicy Smitha|Stiff Leg Deadlift (Smith Machine)|smith|hamstrings|glutes:0.75,lowerBack:0.5,adductors:0.25,forearms:0.25
Prostowanie bioder 45° na pośladki|45 Degree Hip Extension (Glute Bias)|bodyweight|glutes|hamstrings:0.5,lowerBack:0.25|bw_added
Wykrok w tył z deficytu na suwnicy Smitha|Deficit Reverse Lunge (Smith Machine)|smith|glutes|quads:0.75,adductors:0.5,hamstrings:0.25,abductors:0.25
Prostowanie nóg w odchyleniu|Reclined Leg Extension (Machine)|machine|quads
Sissy squat|Sissy Squat|bodyweight|quads||bw_added
Unoszenie kolana na wyciągu z mankietem|Cuffed Hip Flexor Raise (Cable)|cable|hipFlexors|quads:0.25
Wspięcia na palce w rozciągnięciu|Lengthened Partial Calf Raise|machine|calves
Tibialis raise|Tibialis Raise|bodyweight|calves||bw_added
Uginanie nadgarstków na wyciągu|Wrist Curl (Cable)|cable|forearms
Prostowanie nadgarstków na wyciągu|Wrist Extension (Cable)|cable|forearms
`;

const PER_GYM: Equipment[] = ['machine', 'cable', 'smith'];
export const defaultGymSpecific = (e: Equipment) => PER_GYM.includes(e);

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function parse(text: string, sbl: boolean): Exercise[] {
  return text
    .trim()
    .split('\n')
    .map((line) => {
      const [name, en, equipment, primary, secondary, measure, aliases] = line.split('|');
      return {
        id: slug(en),
        name,
        en,
        equipment: equipment as Equipment,
        primary: primary as Muscle,
        secondary: Object.fromEntries((secondary ? secondary.split(',') : []).map((x) => x.split(':')).map(([m, n]) => [m, Number(n)])),
        measure: (measure || 'weight_reps') as Measure,
        aliases: aliases ? aliases.split(';') : [],
        gymSpecific: defaultGymSpecific(equipment as Equipment),
        ...(sbl && { sbl: true }),
      };
    });
}

export const CATALOG: Exercise[] = [...parse(BASE, false), ...parse(SBL, true)];
