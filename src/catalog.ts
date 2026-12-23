import type { Equipment, Exercise, Measure, Muscle } from './types';

// nazwa | nazwa angielska (jak w Hevy) | sprzęt | partia | pomocnicze | pomiar | inne nazwy
// Partie pomocnicze są wpisane tylko przy ciężkich ćwiczeniach złożonych.
const BASE = `
Wyciskanie sztangi leżąc|Bench Press (Barbell)|barbell|chest|triceps,frontDelts
Wyciskanie hantli leżąc|Bench Press (Dumbbell)|dumbbell|chest|triceps,frontDelts
Wyciskanie na suwnicy Smitha leżąc|Bench Press (Smith Machine)|smith|chest|triceps,frontDelts
Wyciskanie wąskim chwytem|Bench Press - Close Grip (Barbell)|barbell|triceps|chest,frontDelts
Wyciskanie sztangi na skosie dodatnim|Incline Bench Press (Barbell)|barbell|chest|frontDelts,triceps
Wyciskanie hantli na skosie dodatnim|Incline Bench Press (Dumbbell)|dumbbell|chest|frontDelts,triceps
Wyciskanie na suwnicy Smitha na skosie dodatnim|Incline Bench Press (Smith Machine)|smith|chest|frontDelts,triceps
Wyciskanie sztangi na skosie ujemnym|Decline Bench Press (Barbell)|barbell|chest|triceps
Wyciskanie na maszynie siedząc|Chest Press (Machine)|machine|chest|triceps,frontDelts||Seated Chest Press (Machine);Iso-Lateral Chest Press (Machine)
Wyciskanie na maszynie na skosie dodatnim|Incline Chest Press (Machine)|machine|chest|frontDelts,triceps
Rozpiętki na maszynie|Chest Fly (Machine)|machine|chest|||Butterfly (Pec Deck);Pec Deck
Rozpiętki z hantlami|Chest Fly (Dumbbell)|dumbbell|chest
Rozpiętki z hantlami na skosie dodatnim|Incline Chest Fly (Dumbbell)|dumbbell|chest
Rozpiętki na wyciągu|Cable Fly Crossovers|cable|chest|||Chest Fly (Cable);Seated Chest Flys (Cable)
Rozpiętki na wyciągu od dołu|Low Cable Fly Crossovers|cable|chest
Dipy|Chest Dip|bodyweight|chest|triceps,frontDelts|bw_added|Chest Dip (Weighted);Dip
Dipy na triceps|Triceps Dip|bodyweight|triceps|chest|bw_added|Triceps Dip (Weighted)
Dipy ze wspomaganiem|Chest Dip (Assisted)|machine|chest|triceps,frontDelts|bw_assisted|Triceps Dip (Assisted)
Dipy na maszynie|Seated Dip Machine|machine|triceps|chest
Pompki|Push Up|bodyweight|chest||bw_added|Push Up (Weighted)
Wyciskanie żołnierskie|Overhead Press (Barbell)|barbell|frontDelts|triceps,sideDelts||Standing Military Press (Barbell);Seated Overhead Press (Barbell)
Wyciskanie hantli nad głowę|Shoulder Press (Dumbbell)|dumbbell|frontDelts|triceps,sideDelts||Overhead Press (Dumbbell)
Wyciskanie nad głowę na maszynie|Shoulder Press (Machine Plates)|machine|frontDelts|triceps,sideDelts||Seated Shoulder Press (Machine);Shoulder Press (Machine)
Wyciskanie nad głowę na suwnicy Smitha|Overhead Press (Smith Machine)|smith|frontDelts|triceps,sideDelts
Arnoldki|Arnold Press (Dumbbell)|dumbbell|frontDelts|triceps,sideDelts
Wznosy hantli bokiem|Lateral Raise (Dumbbell)|dumbbell|sideDelts
Wznosy bokiem na wyciągu|Lateral Raise (Cable)|cable|sideDelts|||Single Arm Lateral Raise (Cable)
Wznosy bokiem na maszynie|Lateral Raise (Machine)|machine|sideDelts
Wznosy hantli przodem|Front Raise (Dumbbell)|dumbbell|frontDelts
Wznosy przodem na wyciągu|Front Raise (Cable)|cable|frontDelts
Podciąganie sztangi wzdłuż tułowia|Upright Row (Barbell)|barbell|sideDelts
Odwrotne rozpiętki na maszynie|Rear Delt Reverse Fly (Machine)|machine|rearDelts
Odwrotne rozpiętki z hantlami|Rear Delt Reverse Fly (Dumbbell)|dumbbell|rearDelts
Odwrotne rozpiętki na wyciągu|Rear Delt Reverse Fly (Cable)|cable|rearDelts
Przyciąganie liny do twarzy|Face Pull|cable|rearDelts
Podciąganie nachwytem|Pull Up|bodyweight|lats|biceps,upperBack|bw_added|Pull Up (Weighted);Wide Pull Up
Podciąganie podchwytem|Chin Up|bodyweight|lats|biceps,upperBack|bw_added|Chin Up (Weighted)
Podciąganie ze wspomaganiem|Pull Up (Assisted)|machine|lats|biceps,upperBack|bw_assisted|Chin Up (Assisted)
Ściąganie drążka wyciągu górnego|Lat Pulldown (Cable)|cable|lats|biceps||Lat Pulldown - Wide Grip (Cable)
Ściąganie drążka wąskim chwytem|Lat Pulldown - Close Grip (Cable)|cable|lats|biceps
Ściąganie na maszynie|Lat Pulldown (Machine)|machine|lats|biceps||Iso-Lateral Lat Pulldown (Machine)
Ściąganie prostymi rękami|Straight Arm Lat Pulldown (Cable)|cable|lats
Pullover na maszynie|Pullover (Machine)|machine|lats
Pullover z hantlem|Pullover (Dumbbell)|dumbbell|lats
Wiosłowanie sztangą|Bent Over Row (Barbell)|barbell|upperBack|lats,biceps,lowerBack
Wiosłowanie Pendlaya|Pendlay Row (Barbell)|barbell|upperBack|lats,biceps
Wiosłowanie hantlem|Dumbbell Row|dumbbell|lats|upperBack,biceps||Bent Over Row (Dumbbell)
Wiosłowanie hantlami w podporze na ławce|Chest Supported Incline Row (Dumbbell)|dumbbell|upperBack|lats,biceps
Wiosłowanie na wyciągu siedząc|Seated Cable Row - V Grip (Cable)|cable|upperBack|lats,biceps||Seated Row (Cable)
Wiosłowanie na wyciągu szerokim chwytem|Seated Cable Row - Bar Wide Grip|cable|upperBack|lats,biceps
Wiosłowanie na maszynie|Seated Row (Machine)|machine|upperBack|lats,biceps||Iso-Lateral Row (Machine);Iso-Lateral High Row (Machine);Iso-Lateral Low Row
Wiosłowanie półsztangą|T Bar Row|barbell|upperBack|lats,biceps
Wiosłowanie odwrócone|Inverted Row|bodyweight|upperBack|lats,biceps|bw_added
Szrugsy ze sztangą|Shrug (Barbell)|barbell|traps
Szrugsy z hantlami|Shrug (Dumbbell)|dumbbell|traps
Szrugsy na maszynie|Shrug (Machine)|machine|traps|||Shrug (Smith Machine)
Szrugsy na wyciągu|Shrug (Cable)|cable|traps
Martwy ciąg|Deadlift (Barbell)|barbell|glutes|hamstrings,lowerBack,quads,traps
Martwy ciąg sumo|Sumo Deadlift|barbell|glutes|quads,adductors,lowerBack
Martwy ciąg z trap barem|Deadlift (Trap bar)|barbell|quads|glutes,lowerBack,traps
Martwy ciąg ze stojaków|Rack Pull|barbell|lowerBack|glutes,traps
Rumuński martwy ciąg|Romanian Deadlift (Barbell)|barbell|hamstrings|glutes,lowerBack
Rumuński martwy ciąg z hantlami|Romanian Deadlift (Dumbbell)|dumbbell|hamstrings|glutes,lowerBack
Martwy ciąg na prostych nogach|Straight Leg Deadlift|barbell|hamstrings|glutes,lowerBack
Dzień dobry|Good Morning (Barbell)|barbell|hamstrings|glutes,lowerBack
Prostowanie grzbietu na ławce rzymskiej|Back Extension (Hyperextension)|bodyweight|lowerBack||bw_added|Back Extension (Weighted Hyperextension)
Prostowanie grzbietu na maszynie|Back Extension (Machine)|machine|lowerBack
Przysiad ze sztangą|Squat (Barbell)|barbell|quads|glutes,adductors||Full Squat
Przysiad przedni|Front Squat|barbell|quads|glutes
Przysiad na suwnicy Smitha|Squat (Smith Machine)|smith|quads|glutes,adductors
Hack przysiad|Hack Squat (Machine)|machine|quads|glutes,adductors||Hack Squat
Pendulum squat|Pendulum Squat (Machine)|machine|quads|glutes,adductors
Belt squat|Belt Squat (Machine)|machine|quads|glutes,adductors
Przysiad goblet|Goblet Squat|dumbbell|quads|glutes
Przysiad bułgarski|Bulgarian Split Squat|dumbbell|quads|glutes,adductors
Wypychanie nogami na suwnicy|Leg Press (Machine)|machine|quads|glutes,adductors||Leg Press Horizontal (Machine)
Wypychanie jedną nogą na suwnicy|Single Leg Press (Machine)|machine|quads|glutes,adductors
Wykroki z hantlami|Lunge (Dumbbell)|dumbbell|quads|glutes,adductors||Walking Lunge (Dumbbell);Walking Lunge
Zakroki|Reverse Lunge (Dumbbell)|dumbbell|glutes|quads
Wejścia na skrzynię|Dumbbell Step Up|dumbbell|quads|glutes||Step Up
Prostowanie nóg na maszynie|Leg Extension (Machine)|machine|quads
Prostowanie jednej nogi na maszynie|Single Leg Extensions|machine|quads
Uginanie nóg siedząc|Seated Leg Curl (Machine)|machine|hamstrings
Uginanie nóg leżąc|Lying Leg Curl (Machine)|machine|hamstrings
Uginanie nóg stojąc|Standing Leg Curls|machine|hamstrings
Nordic curl|Nordic Hamstrings Curls|bodyweight|hamstrings||bw_added
Hip thrust ze sztangą|Hip Thrust (Barbell)|barbell|glutes|hamstrings
Hip thrust na maszynie|Hip Thrust (Machine)|machine|glutes|hamstrings
Mostek biodrowy|Glute Bridge|bodyweight|glutes||bw_added
Odwodzenie nogi w tył na wyciągu|Glute Kickback (Cable)|cable|glutes|||Cable Glute Kickback
Odwodzenie nogi w tył na maszynie|Glute Kickback (Machine)|machine|glutes
Przywodzenie nóg na maszynie|Hip Adduction (Machine)|machine|adductors
Odwodzenie nóg na maszynie|Hip Abduction (Machine)|machine|abductors
Wspięcia na palce stojąc na maszynie|Standing Calf Raise (Machine)|machine|calves|||Standing Calf Raise;Standing Calf Raise (Smith)
Wspięcia na palce siedząc|Seated Calf Raise|machine|calves
Wspięcia na palce na suwnicy|Calf Press (Machine)|machine|calves|||Calf Extension (Machine)
Wspięcia na jednej nodze|Single Leg Standing Calf Raise|bodyweight|calves||bw_added|Single Leg Standing Calf Raise (Dumbbell)
Uginanie ramion ze sztangą|Bicep Curl (Barbell)|barbell|biceps
Uginanie ramion ze sztangą łamaną|EZ Bar Biceps Curl|barbell|biceps
Uginanie ramion z hantlami|Bicep Curl (Dumbbell)|dumbbell|biceps
Uginanie ramion na wyciągu|Bicep Curl (Cable)|cable|biceps
Uginanie ramion na maszynie|Bicep Curl (Machine)|machine|biceps
Uginanie na modlitewniku ze sztangą|Preacher Curl (Barbell)|barbell|biceps
Uginanie na modlitewniku z hantlem|Preacher Curl (Dumbbell)|dumbbell|biceps
Uginanie na modlitewniku na maszynie|Preacher Curl (Machine)|machine|biceps
Uginanie młotkowe|Hammer Curl (Dumbbell)|dumbbell|biceps
Uginanie młotkowe na wyciągu|Hammer Curl (Cable)|cable|biceps|||Cable Hammer Curl;Rope Cable Curl
Uginanie na ławce skośnej|Seated Incline Curl (Dumbbell)|dumbbell|biceps
Uginanie w podporze o udo|Concentration Curl|dumbbell|biceps
Spider curl|Spider Curl (Dumbbell)|dumbbell|biceps|||Spider Curl (Barbell)
Prostowanie ramion na wyciągu|Triceps Pushdown|cable|triceps
Prostowanie ramion na wyciągu z liną|Triceps Rope Pushdown|cable|triceps
Prostowanie jednej ręki na wyciągu|Single Arm Triceps Pushdown (Cable)|cable|triceps
Prostowanie ramion zza głowy na wyciągu|Overhead Triceps Extension (Cable)|cable|triceps
Prostowanie ramion zza głowy z hantlem|Triceps Extension (Dumbbell)|dumbbell|triceps
Prostowanie ramion na maszynie|Triceps Extension (Machine)|machine|triceps
Wyciskanie francuskie|Skullcrusher (Barbell)|barbell|triceps
Wyciskanie francuskie z hantlami|Skullcrusher (Dumbbell)|dumbbell|triceps
Odwodzenie ręki w tył na triceps|Triceps Kickback (Cable)|cable|triceps|||Triceps Kickback (Dumbbell)
Uginanie nadgarstków|Behind the Back Bicep Wrist Curl (Barbell)|barbell|forearms|||Seated Palms Up Wrist Curl
Prostowanie nadgarstków|Seated Wrist Extension (Barbell)|barbell|forearms
Uginanie nachwytem|Reverse Curl (Barbell)|barbell|forearms|||Reverse Curl (Dumbbell);Reverse Curl (Cable)
Zwis na drążku|Dead Hang|bodyweight|forearms||time
Spacer farmera|Farmers Walk|dumbbell|forearms||time
Brzuszki|Crunch|bodyweight|abs||bw_added|Crunch (Weighted)
Brzuszki na wyciągu|Cable Crunch|cable|abs
Brzuszki na maszynie|Crunch (Machine)|machine|abs
Brzuszki na ławce skośnej|Decline Crunch|bodyweight|abs||bw_added|Decline Crunch (Weighted)
Unoszenie nóg w zwisie|Hanging Leg Raise|bodyweight|abs||bw_added
Unoszenie kolan w zwisie|Hanging Knee Raise|bodyweight|abs||bw_added
Deska|Plank|bodyweight|abs||time
Kółko do brzucha|Ab Wheel|other|abs||reps
Russian twist|Russian Twist (Bodyweight)|bodyweight|abs||bw_added|Russian Twist (Weighted)
Zginanie szyi z obciążeniem|Lying Neck Curls (Weighted)|other|traps|||Lying Neck Curls
Prostowanie szyi z obciążeniem|Lying Neck Extension (Weighted)|other|traps
`;

// Ćwiczenia popularne w społeczności science-based lifting (SBL).
const SBL = `
Kelso shrug na wyciągu|Kelso Shrug (Cable)|cable|upperBack
Kelso shrug z hantlami w podporze|Kelso Shrug (Dumbbell)|dumbbell|upperBack|||Chest Supported Shrug
Kelso shrug na maszynie do wiosłowania|Kelso Shrug (Machine)|machine|upperBack
Keenan flap w płaszczyźnie czołowej|Keenan Flap (Frontal)|cable|lats|||Keenan Flaps;Cuffed Cable Frontal Adduction
Keenan flap w płaszczyźnie strzałkowej|Keenan Flap (Sagittal)|cable|lats|||Cuffed Lat Pullover
Lat pull-around po skosie|Cross-Body Lat Pull-Around|cable|lats|||Lat Pull-Around
Lat prayer|Lat Prayer|cable|lats
Ściąganie jednorącz w płaszczyźnie czołowej|Single Arm Frontal Plane Pulldown|cable|lats|biceps||Single Arm Lat Pulldown
Wiosłowanie na najszerszy, łokieć przy tułowiu|Sagittal Plane Lat Row|cable|lats|biceps||Single Arm Lat Row
Wiosłowanie na górny grzbiet w podporze|Upper Back Row (Chest Supported Machine)|machine|upperBack|lats,biceps||Upper Back Row
Katana extension|Katana Extension|cable|triceps|||Cross Cable Overhead Triceps Extension
Prostowanie ramion na skrzyżowanych linkach|Cross Cable Triceps Pushdown|cable|triceps|||Crossbody Triceps Extension
Prostowanie jednorącz z mankietem|Cuffed Single Arm Triceps Extension|cable|triceps
JM press|JM Press (Barbell)|barbell|triceps|chest
JM press na suwnicy Smitha|JM Press (Smith Machine)|smith|triceps|chest
Bayesian curl|Bayesian Curl (Cable)|cable|biceps|||Behind the Back Curl (Cable);Behind the Back Cable Curl
Młotki na modlitewniku|Preacher Hammer Curl (Dumbbell)|dumbbell|biceps
Modlitewnik jednorącz na wyciągu|Single Arm Preacher Curl (Cable)|cable|biceps
Wznosy bokiem z mankietem na wyciągu|Cuffed Lateral Raise (Cable)|cable|sideDelts
Wznosy bokiem w leżeniu na skosie|Lying Incline Lateral Raise (Dumbbell)|dumbbell|sideDelts
Wznosy bokiem w pełnym zakresie|Super ROM Lateral Raise|dumbbell|sideDelts
Lu raise|Lu Raise|dumbbell|sideDelts
Y-raise na wyciągu|Y Raise (Cable)|cable|sideDelts
Odwrotne rozpiętki z mankietem na wyciągu|Cuffed Rear Delt Fly (Cable)|cable|rearDelts
Odwrotne rozpiętki jednorącz bokiem na maszynie|Single Arm Reverse Pec Deck|machine|rearDelts
Rozpiętki z mankietem na wyciągu|Cuffed Chest Fly (Cable)|cable|chest
Wyciskanie jednorącz na wyciągu na dół klatki|Costal Press (Cable)|cable|chest
Wyciskanie jednorącz na wyciągu na górę klatki|Clavicular Press (Cable)|cable|chest
Larsen press|Larsen Press (Barbell)|barbell|chest|triceps,frontDelts
Pompki z deficytu|Deficit Push Up|bodyweight|chest||bw_added
Rumuński martwy ciąg B-stance|B-Stance Romanian Deadlift|dumbbell|hamstrings|glutes,lowerBack
Martwy ciąg na prostych nogach na suwnicy Smitha|Stiff Leg Deadlift (Smith Machine)|smith|hamstrings|glutes,lowerBack
Prostowanie bioder 45° na pośladki|45 Degree Hip Extension (Glute Bias)|bodyweight|glutes||bw_added
Wykrok w tył z deficytu na suwnicy Smitha|Deficit Reverse Lunge (Smith Machine)|smith|glutes|quads,adductors
Prostowanie nóg w odchyleniu|Reclined Leg Extension (Machine)|machine|quads
Sissy squat|Sissy Squat|bodyweight|quads||bw_added
Unoszenie kolana na wyciągu z mankietem|Cuffed Hip Flexor Raise (Cable)|cable|hipFlexors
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
        secondary: secondary ? (secondary.split(',') as Muscle[]) : [],
        measure: (measure || 'weight_reps') as Measure,
        aliases: aliases ? aliases.split(';') : [],
        gymSpecific: defaultGymSpecific(equipment as Equipment),
        ...(sbl && { sbl: true }),
      };
    });
}

export const CATALOG: Exercise[] = [...parse(BASE, false), ...parse(SBL, true)];
