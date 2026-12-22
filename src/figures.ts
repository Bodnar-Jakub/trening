import type { Exercise, Muscle } from './types';

// Rysunki ćwiczeń w polu 64×64, zapisane jako punkty stawów. Własne, bez zewnętrznych obrazów.
// @x  wstawia pozę bazową
// h   głowa            t  tułów z boku       f  tułów z przodu
// l   kończyna         k  kończyna z tyłu    a  ręka przed tułowiem
// w u talerz z boku    B  sztanga z przodu (x,y,pół długości), b to samo za ciałem
// d   hantel (x,y,kąt) g  uchwyt, wałek      c  linka
// m   rama maszyny     p  oparcie, ławka     o  rolka    s  stos (x,y)    y  strzałka ruchu
const BASES = `
floor|m 4,59 60,59
lie|h 9,36 t 17,38 34,39 l 34,39 47,37 48,57 53,57 p 8,46 40,46 m 14,49 14,58 m 34,49 34,58
inc|p 8,31 25,50 38,50 m 27,53 27,59 m 13,42 13,59 h 11,21 t 17,29 29,44 l 29,44 43,42 44,57 49,57
sup|p 50,25 31,48 m 41,40 48,59 m 32,51 28,59 h 48,11 t 41,19 25,37 l 25,37 24,48 12,57
side|h 32,8 t 32,18 32,35 l 32,35 33,46 32,57 37,57
sideL|h 24,8 t 24,18 24,35 l 24,35 25,46 24,57 29,57
front|h 32,8 f 26,18 38,18 36,34 28,34 l 29,34 28,46 27,57 l 35,34 36,46 37,57
up|h 32,17 f 26,26 38,26 36,40 28,40 l 29,40 28,49 27,58 l 35,40 36,49 37,58
sitf|p 24,48 40,48 m 32,51 32,59 h 32,16 f 26,25 38,25 36,40 28,40 l 29,40 21,43 20,57 l 35,40 43,43 44,57
sit|p 14,22 17,43 p 19,46 33,46 m 26,49 26,59 m 14,59 46,59 h 23,12 t 23,22 25,39 l 25,39 39,39 41,57 45,57
sitn|p 17,46 33,46 m 26,49 26,59 m 14,59 46,59 h 23,12 t 23,22 25,39 l 25,39 39,39 41,57 45,57
pre|p 10,46 24,46 m 17,49 17,59 p 28,28 40,39 m 35,40 35,59 h 20,11 t 20,21 17,39 l 17,39 30,43 30,57 35,57
hinge|h 48,15 t 41,21 22,31 l 22,31 29,43 24,57 29,57
sq|h 37,12 t 34,21 22,37 l 22,37 40,38 33,57 38,57
sqf|h 32,11 f 26,20 38,20 36,35 28,35 l 29,35 15,40 18,57 13,57 l 35,35 49,40 46,57 51,57
split|h 31,8 t 31,18 28,34 k 28,34 23,50 9,56 l 28,34 43,38 41,57 46,57
hang|m 16,4 40,4 m 40,4 40,59 h 31,15 t 24,19 24,36 a 24,19 24,6
towR|m 58,3 58,59 o 57,7
towL|m 6,3 6,59 o 7,7
lowR|m 58,3 58,59 o 57,54
lowL|m 6,3 6,59 o 7,54
mastL|m 6,3 6,59
two|m 5,3 5,59 m 59,3 59,59
rails|m 6,3 6,59 m 58,3 58,59
press|p 6,31 21,51 m 14,45 10,59 m 6,59 40,59 60,33 h 13,23 t 17,33 27,46 a 17,34 21,45 30,47
floorup|m 4,59 60,59
`;

const FIGURES = `
bench-press-barbell|@lie a 19,37 22,26 22,17 w 22,13
bench-press-dumbbell|@lie a 19,37 22,26 22,15 d 22,12,0
bench-press-smith-machine|m 22,2 22,59 @lie a 19,37 22,26 22,17 w 22,13
bench-press-close-grip-barbell|@lie a 18,37 31,31 25,22 w 25,18
incline-bench-press-barbell|@inc a 18,30 26,20 26,12 w 26,10
incline-bench-press-dumbbell|@inc a 18,30 26,20 26,12 d 26,9,0
incline-bench-press-smith-machine|m 26,2 26,59 @inc a 18,30 26,20 26,12 w 26,10
decline-bench-press-barbell|p 8,52 36,36 m 13,53 13,59 m 34,40 34,59 h 8,42 t 15,42 32,31 l 32,31 45,27 49,40 g 44,40 44,34 a 17,40 19,28 19,18 w 19,14
chest-press-machine|@sit s 50,30 a 24,23 33,30 43,26 g 44,19 44,33 y 34,18 42,18
incline-chest-press-machine|@sit s 50,30 a 24,23 34,23 43,14 g 40,9 47,19 y 32,14 38,7
chest-fly-machine|m 6,4 58,4 @sitf a 26,26 14,27 14,14 a 38,26 50,27 50,14 g 10,11 10,28 g 54,11 54,28 y 18,9 25,9 y 46,9 39,9
chest-fly-dumbbell|p 25,47 39,47 m 27,50 27,59 m 37,50 37,59 f 26,38 38,38 37,44 27,44 l 28,44 19,46 18,57 l 36,44 45,46 46,57 a 26,38 13,35 8,24 a 38,38 51,35 56,24 h 32,31 d 8,20,0 d 56,20,0 y 16,17 25,13 y 48,17 39,13
incline-chest-fly-dumbbell|p 32,10 32,46 @sitf a 26,26 13,26 7,16 a 38,26 51,26 57,16 d 7,12,0 d 57,12,0 y 14,8 22,5 y 50,8 42,5
cable-fly-crossovers|@two o 6,7 o 58,7 c 7,8 20,37 c 57,8 44,37 @front a 26,19 16,26 21,36 a 38,19 48,26 43,36 g 18,39 23,36 g 46,39 41,36
low-cable-fly-crossovers|@two o 6,54 o 58,54 c 7,53 21,12 c 57,53 43,12 @front a 26,19 15,23 21,13 a 38,19 49,23 43,13 g 19,10 24,14 g 45,10 40,14
chest-dip|g 14,35 50,35 m 17,37 17,59 m 47,37 47,59 h 39,9 t 34,18 28,35 l 28,35 32,46 20,51 a 34,19 23,23 30,33
triceps-dip|g 14,37 50,37 m 17,39 17,59 m 47,39 47,59 h 32,7 t 32,17 32,34 l 32,34 35,46 26,52 a 32,18 30,27 31,35
chest-dip-assisted|g 14,32 46,32 m 17,34 17,59 p 20,56 38,56 s 50,30 h 35,7 t 32,16 29,32 l 29,32 33,50 21,50 a 32,17 23,22 29,30 y 43,54 43,44
seated-dip-machine|@sit s 50,30 a 24,23 19,32 31,33 g 27,34 38,34 y 34,17 34,27
push-up|@floor h 55,27 t 47,32 27,42 l 27,42 8,54 7,56 a 46,33 47,45 47,56 51,56
overhead-press-barbell|@up a 26,26 17,19 19,8 a 38,26 47,19 45,8 B 32,7,28
shoulder-press-dumbbell|@up a 26,26 16,21 17,10 a 38,26 48,21 47,10 d 16,7,0 d 48,7,0
shoulder-press-machine-plates|p 32,8 32,44 m 6,4 6,59 m 58,4 58,59 @sitf a 26,26 14,25 15,12 a 38,26 50,25 49,12 g 6,11 20,11 g 44,11 58,11
overhead-press-smith-machine|@rails @up a 26,26 17,19 19,8 a 38,26 47,19 45,8 B 32,7,21
arnold-press-dumbbell|@up a 26,26 20,35 23,24 a 38,26 44,35 41,24 d 21,20,90 d 43,20,90 y 13,18 10,10 17,5 y 51,18 54,10 47,5
lateral-raise-dumbbell|@front a 26,19 17,20 8,20 a 38,19 47,20 56,20 d 7,20,90 d 57,20,90
lateral-raise-cable|@lowL c 8,53 55,20 @front a 38,19 47,20 55,20 a 26,19 18,26 26,32 g 56,16 56,24
lateral-raise-machine|@sitf s 1,34 a 26,26 14,24 15,36 a 38,26 50,24 49,36 g 9,20 18,20 g 46,20 55,20 y 9,32 9,25 y 55,32 55,25
front-raise-dumbbell|@sideL a 24,19 36,20 48,20 d 51,20,90 y 48,38 54,29
front-raise-cable|@lowL c 8,53 51,20 @side a 32,19 42,20 51,20 g 52,16 52,24
upright-row-barbell|@front a 26,19 14,17 24,28 a 38,19 50,17 40,28 B 32,29,24
rear-delt-reverse-fly-machine|m 6,4 58,4 m 32,4 32,12 @sitf a 26,26 16,26 8,26 a 38,26 48,26 56,26 g 7,20 7,32 g 57,20 57,32 y 16,17 9,14 y 48,17 55,14
rear-delt-reverse-fly-dumbbell|f 25,25 39,25 37,37 27,37 l 28,37 25,47 26,58 l 36,37 39,47 38,58 a 25,26 16,24 8,18 a 39,26 48,24 56,18 h 32,28 d 7,16,60 d 57,16,120
rear-delt-reverse-fly-cable|@two o 6,10 o 58,10 c 7,10 54,22 c 57,10 10,22 @front a 26,19 18,21 10,22 a 38,19 46,21 54,22
face-pull|c 32,1 19,12 c 32,1 45,12 @up a 26,26 13,25 18,13 a 38,26 51,25 46,13 g 16,10 20,15 g 48,10 44,15
pull-up|m 6,5 58,5 h 32,15 f 26,24 38,24 36,39 28,39 l 29,39 29,49 27,58 l 35,39 35,49 37,58 a 26,24 14,18 12,6 a 38,24 50,18 52,6
chin-up|m 6,5 58,5 h 32,13 f 26,23 38,23 36,38 28,38 l 29,38 27,48 30,57 l 35,38 33,48 36,57 a 26,24 20,30 22,6 a 38,24 44,30 42,6
pull-up-assisted|m 6,5 58,5 p 21,57 43,57 m 32,57 58,57 58,5 h 32,15 f 26,24 38,24 36,38 28,38 l 29,38 28,51 l 35,38 36,51 a 26,24 14,18 12,6 a 38,24 50,18 52,6 y 50,50 50,40
lat-pulldown-cable|@sitf c 32,0 32,7 g 7,11 14,7 50,7 57,11 a 26,26 14,20 13,8 a 38,26 50,20 51,8
lat-pulldown-close-grip-cable|@sitf c 32,0 32,5 a 26,26 19,19 27,7 a 38,26 45,19 37,7 g 25,5 39,5
lat-pulldown-machine|m 5,59 5,3 59,3 59,59 @sitf a 26,26 14,21 13,10 a 38,26 50,21 51,10 g 5,9 18,9 g 46,9 59,9
straight-arm-lat-pulldown-cable|@towR c 56,8 45,32 @sideL a 24,19 34,26 44,32 g 42,36 47,29 y 51,31 46,42
pullover-machine|@sit a 24,23 32,16 28,5 g 22,4 36,4 y 42,9 47,17 45,26
pullover-dumbbell|@lie a 18,37 13,26 6,20 d 5,16,45 y 14,13 24,15 29,22
bent-over-row-barbell|@hinge a 40,22 29,30 38,38 w 39,41
pendlay-row-barbell|h 51,20 t 43,25 22,29 l 22,29 30,42 24,57 29,57 a 42,26 42,38 42,48 w 42,51 @floor
dumbbell-row|p 40,43 61,43 m 45,46 45,59 m 57,46 57,59 h 54,16 t 46,22 25,28 l 25,28 31,42 27,57 32,57 k 47,23 51,32 51,41 a 44,24 32,28 35,38 d 35,41,0
chest-supported-incline-row-dumbbell|@sup a 40,21 28,29 38,38 d 39,41,0
seated-cable-row-v-grip-cable|m 60,8 60,59 o 59,37 p 8,48 26,48 m 17,51 17,59 h 19,14 t 19,24 20,42 l 20,42 36,37 48,47 50,42 m 52,38 52,54 a 20,25 11,34 28,37 c 30,37 59,37 g 30,33 30,41
seated-cable-row-bar-wide-grip|m 60,8 60,59 o 59,31 p 8,48 26,48 m 17,51 17,59 h 19,14 t 19,24 20,42 l 20,42 36,37 48,47 50,42 m 52,38 52,54 a 20,25 8,26 28,31 c 30,31 59,31 g 30,20 30,42
seated-row-machine|p 32,23 32,34 @sitn s 50,30 a 24,23 13,32 38,32 g 40,26 40,38
t-bar-row|g 4,58 52,41 @hinge a 40,22 30,32 38,43 w 47,43
inverted-row|m 12,8 12,59 m 34,8 34,59 @floor h 13,24 t 19,30 35,42 l 35,42 55,54 57,50 a 20,30 28,23 23,14 u 23,12
shrug-barbell|@front a 26,19 22,29 23,39 a 38,19 42,29 41,39 B 32,40,28 y 13,24 13,13 y 51,24 51,13
shrug-dumbbell|@front a 26,19 20,29 19,39 a 38,19 44,29 45,39 d 18,42,90 d 46,42,90 y 13,24 13,13 y 51,24 51,13
shrug-machine|m 5,59 5,42 m 59,59 59,42 @front a 26,19 20,29 19,39 a 38,19 44,29 45,39 g 5,41 21,41 g 43,41 59,41 y 13,24 13,13 y 51,24 51,13
shrug-cable|@two o 6,54 o 58,54 c 7,53 19,41 c 57,53 45,41 @front a 26,19 20,29 19,39 a 38,19 44,29 45,39 g 16,41 22,41 g 42,41 48,41 y 14,24 14,13 y 50,24 50,13
deadlift-barbell|@floor h 47,14 t 40,21 23,34 l 23,34 35,42 28,57 33,57 a 39,22 40,34 40,46 w 40,50
sumo-deadlift|@floor h 32,11 f 26,20 38,20 36,35 28,35 l 29,35 15,40 15,57 10,57 l 35,35 49,40 49,57 54,57 a 27,21 28,34 28,46 a 37,21 36,34 36,46 B 32,48,29
deadlift-trap-bar|@front a 26,19 18,29 17,39 a 38,19 46,29 47,39 g 17,41 24,47 40,47 47,41 40,36 24,36 17,41 B 32,41,29
rack-pull|m 30,50 53,50 m 50,50 50,59 h 44,11 t 38,19 26,33 l 26,33 32,45 27,57 32,57 a 37,20 40,30 40,39 w 40,42
romanian-deadlift-barbell|@hinge a 40,22 39,33 37,43 w 37,45
romanian-deadlift-dumbbell|@hinge a 40,22 39,33 37,43 d 37,46,0
straight-leg-deadlift|h 50,30 t 42,30 22,27 l 22,27 23,42 23,57 28,57 a 41,31 40,40 38,49 w 38,50 @floor
good-morning-barbell|h 53,19 t 43,22 22,31 l 22,31 27,44 23,57 28,57 a 43,23 45,32 38,18 w 38,14
back-extension-hyperextension|m 8,59 46,59 m 24,59 33,46 m 14,59 18,46 p 26,44 35,39 l 11,55 32,35 t 32,35 49,26 h 57,22 a 47,28 41,34 49,37 g 14,47 19,52 y 53,40 57,32
back-extension-machine|@sitn a 24,23 32,27 25,31 g 13,18 16,26 p 14,16 16,28 y 13,10 7,16 6,24
squat-barbell|b 32,19,29 @sqf a 26,21 17,28 18,19 a 38,21 47,28 46,19
front-squat|@sq a 34,22 46,27 48,20 w 49,18
squat-smith-machine|@rails b 32,19,21 @sqf a 26,21 17,28 18,19 a 38,21 47,28 46,19
hack-squat-machine|m 6,20 44,59 58,59 m 42,56 60,46 p 13,17 27,37 h 22,8 t 23,18 31,34 l 31,34 47,27 50,48 a 24,19 33,23 26,11 w 13,34
pendulum-squat-machine|m 6,5 24,9 o 6,5 p 26,12 16,35 @sq a 34,22 42,29 38,20 w 14,48 m 7,7 14,44 y 47,14 52,23 50,33
belt-squat-machine|m 48,17 48,59 c 25,40 25,52 @sq a 34,22 41,27 48,26 g 18,33 27,41 u 25,53
goblet-squat|@sqf a 26,21 20,31 30,29 a 38,21 44,31 34,29 d 32,27,90
bulgarian-split-squat|p 2,45 14,45 m 8,48 8,59 h 31,8 t 31,18 28,34 k 28,34 24,51 9,40 l 28,34 43,38 41,57 46,57 a 31,19 32,29 33,38 d 33,41,0
leg-press-machine|@press l 27,46 32,28 45,30 g 39,20 51,36 w 53,20
single-leg-press-machine|@press k 27,46 41,48 42,56 l 27,46 32,28 45,30 g 39,20 51,36 w 53,20
lunge-dumbbell|@split a 31,19 32,29 33,38 d 33,41,0
reverse-lunge-dumbbell|@split a 31,19 32,29 33,38 d 33,41,0 y 20,28 9,28
dumbbell-step-up|p 37,44 59,44 m 39,47 39,59 m 57,47 57,59 h 32,7 t 31,17 28,32 k 28,32 28,45 23,57 28,57 l 28,32 43,29 43,40 48,40 a 31,18 27,28 28,37 d 28,40,0
leg-extension-machine|p 14,22 17,43 p 19,46 33,46 m 26,49 26,59 m 14,59 46,59 m 36,46 52,40 h 23,12 t 23,22 25,39 l 25,39 39,39 56,32 58,27 a 24,23 20,33 25,41 u 50,29 y 52,53 59,44
single-leg-extensions|p 14,22 17,43 p 19,46 33,46 m 26,49 26,59 m 14,59 46,59 h 23,12 t 23,22 25,39 k 25,39 39,39 41,55 45,55 l 25,39 39,39 56,32 58,27 a 24,23 20,33 25,41 u 50,29
seated-leg-curl-machine|p 14,22 17,43 p 19,46 31,46 m 26,49 26,59 m 14,59 58,59 p 30,32 38,32 h 23,12 t 23,22 25,39 l 25,39 41,39 36,54 40,56 a 24,23 22,33 29,34 u 31,54 y 56,37 53,48 45,53
lying-leg-curl-machine|p 6,44 38,44 m 12,47 12,59 m 34,47 34,59 h 8,34 t 15,37 33,38 l 33,38 47,39 45,23 50,22 a 16,38 14,46 10,50 u 39,22 y 57,36 55,24 48,14
standing-leg-curls|m 48,14 48,59 p 40,28 40,41 h 32,8 t 31,18 30,35 k 30,35 31,46 30,57 35,57 l 30,35 33,46 17,46 15,41 a 31,19 39,25 47,22 u 21,40 y 9,55 7,46 10,37
nordic-hamstrings-curls|@floor h 50,12 t 45,21 35,38 l 35,38 27,55 11,55 a 44,22 38,30 46,31 p 9,49 16,49 y 55,26 59,36
hip-thrust-barbell|p 4,38 17,38 m 10,41 10,59 @floor h 9,25 t 16,32 34,32 l 34,32 47,33 47,57 52,57 a 17,33 25,38 33,28 w 34,22
hip-thrust-machine|p 4,38 17,38 m 10,41 10,59 m 4,59 60,59 60,24 34,24 h 9,25 t 16,32 34,32 l 34,32 47,33 47,57 52,57 a 17,33 24,38 30,35 p 29,25 39,25 w 53,24
glute-bridge|@floor h 8,51 t 15,51 33,40 l 33,40 47,38 47,56 52,56 a 16,52 24,55 33,55 y 33,31 33,21
glute-kickback-cable|m 58,3 58,59 o 57,54 c 57,54 11,48 h 42,11 t 38,20 30,35 l 30,35 31,46 31,57 36,57 l 30,35 21,41 10,47 a 38,21 46,28 56,26 g 10,42 14,50
glute-kickback-machine|m 58,3 58,59 p 41,30 41,40 h 44,12 t 39,21 29,34 l 29,34 31,46 31,57 36,57 l 29,34 20,40 10,45 a 39,22 47,28 57,25 u 11,51 y 11,37 6,30
hip-adduction-machine|@sitf l 29,40 13,42 12,57 l 35,40 51,42 52,57 a 26,26 21,33 24,40 a 38,26 43,33 40,40 g 19,46 18,55 g 45,46 46,55 y 22,52 28,52 y 42,52 36,52
hip-abduction-machine|@sitf a 26,26 21,33 24,40 a 38,26 43,33 40,40 g 13,42 12,53 g 51,42 52,53 y 10,38 3,38 y 54,38 61,38
standing-calf-raise-machine|m 18,4 18,59 m 18,14 26,14 h 32,8 t 32,18 32,33 l 32,33 33,43 31,52 36,55 p 34,59 46,59 g 26,14 38,14 a 32,19 40,24 38,15 y 48,46 48,34
seated-calf-raise|p 15,46 31,46 m 23,49 23,59 h 21,12 t 21,22 23,39 l 23,39 39,37 39,52 44,55 p 41,59 53,59 p 34,31 44,31 m 44,31 56,31 w 55,29 a 22,23 26,32 35,28 y 52,53 52,43
calf-press-machine|@press l 27,46 36,37 45,30 g 39,20 51,36 w 53,20 y 29,30 35,22
single-leg-standing-calf-raise|h 32,7 t 32,17 32,32 l 32,32 33,43 31,52 36,55 k 32,32 35,43 22,46 p 34,59 46,59 a 32,18 28,28 30,36 y 48,46 48,34
bicep-curl-barbell|@sideL a 24,19 25,31 37,26 w 40,24
ez-bar-biceps-curl|@front a 26,19 20,30 25,24 a 38,19 44,30 39,24 g 6,25 21,25 26,22 32,26 38,22 43,25 58,25 v 9,25,12 v 55,25,12
bicep-curl-dumbbell|@front a 26,19 19,29 18,39 a 38,19 45,29 50,18 d 18,42,0 d 51,15,0
bicep-curl-cable|@lowR c 56,53 38,26 @sideL a 24,19 25,31 37,26 g 36,21 40,30
bicep-curl-machine|p 28,34 42,34 m 35,37 35,59 @sitn a 24,23 38,31 44,18 g 40,16 48,20 s 50,34
preacher-curl-barbell|@pre a 20,22 36,32 44,20 w 46,17
preacher-curl-dumbbell|@pre a 20,22 36,32 44,20 d 46,17,30
preacher-curl-machine|@pre s 50,34 a 20,22 36,32 44,20 g 40,17 49,21 m 47,20 54,33
hammer-curl-dumbbell|@sideL a 24,19 25,31 37,26 d 39,25,75
hammer-curl-cable|@lowR c 56,53 41,28 @sideL a 24,19 25,31 37,25 g 36,20 41,28 44,22
seated-incline-curl-dumbbell|@inc a 18,30 17,42 29,37 d 32,36,60
concentration-curl|p 6,46 22,46 m 14,49 14,59 h 36,14 t 30,22 16,39 l 16,39 34,40 33,57 38,57 a 30,23 35,37 46,29 d 48,27,45
spider-curl-dumbbell|@sup a 40,21 42,34 53,30 d 56,29,75
triceps-pushdown|@towR c 56,8 40,38 @sideL a 24,19 25,31 38,38 g 37,42 42,34
triceps-rope-pushdown|@towR c 56,8 42,31 @sideL a 24,19 25,31 37,38 g 36,41 42,31 45,39
single-arm-triceps-pushdown-cable|@towR c 56,8 40,40 h 24,8 f 18,18 30,18 28,34 20,34 l 21,34 20,46 19,57 l 27,34 28,46 29,57 a 18,19 10,26 19,31 a 30,19 34,29 40,39 g 37,42 43,38
overhead-triceps-extension-cable|@lowL c 8,53 50,8 h 33,13 t 30,22 25,36 l 25,36 34,45 30,57 35,57 k 25,36 20,47 13,56 a 31,22 41,16 50,9 g 48,5 53,13
triceps-extension-dumbbell|d 32,5,90 @up a 26,26 18,14 29,6 a 38,26 46,14 35,6
triceps-extension-machine|p 28,33 42,33 m 35,36 35,59 @sitn a 24,23 37,30 48,26 g 47,20 51,31 s 50,36 y 44,13 52,17
skullcrusher-barbell|@lie a 19,37 23,23 13,20 w 10,18
skullcrusher-dumbbell|@lie a 19,37 23,23 13,20 d 11,18,60
triceps-kickback-cable|m 58,3 58,59 o 57,24 c 56,24 14,22 h 48,15 t 41,21 24,32 l 24,32 30,43 26,57 31,57 a 40,22 28,20 15,22 g 13,18 13,26
behind-the-back-bicep-wrist-curl-barbell|b 32,39,28 @front a 26,19 22,29 24,38 a 38,19 42,29 40,38 y 16,56 16,46 y 48,56 48,46
seated-wrist-extension-barbell|@sitn a 24,23 28,34 44,35 u 49,33 y 57,41 59,33 56,26
reverse-curl-barbell|@front a 26,19 20,30 22,21 a 38,19 44,30 42,21 B 32,22,28
dead-hang|m 6,4 58,4 h 32,17 f 26,25 38,25 36,40 28,40 l 29,40 29,50 29,59 l 35,40 35,50 35,59 a 26,25 23,15 22,5 a 38,25 41,15 42,5
farmers-walk|h 32,8 t 32,18 31,35 k 31,35 25,46 15,54 l 31,35 40,45 43,57 48,57 a 32,19 32,29 32,38 d 32,42,0 y 50,28 60,28
crunch|@floor h 15,36 t 21,42 34,53 l 34,53 45,39 50,56 55,56 a 22,43 30,36 21,33 y 11,25 18,20 25,22
cable-crunch|@towR c 56,8 46,27 h 41,36 t 33,33 20,42 l 20,42 24,56 8,56 a 34,33 45,38 46,28 g 43,25 48,30 @floor
crunch-machine|@sitn p 33,20 33,31 a 24,23 28,33 35,26 y 36,10 44,14 47,23 s 50,34
decline-crunch|p 6,54 38,40 m 12,55 12,59 m 36,43 36,59 h 14,29 t 18,37 32,37 l 32,37 47,28 51,42 g 46,43 46,37 a 19,38 28,31 20,26 y 10,19 18,14 26,17
hanging-leg-raise|@hang l 24,36 38,35 54,33 y 53,52 58,42
hanging-knee-raise|@hang l 24,36 39,30 39,46 y 53,45 53,33
plank|@floor h 55,34 t 47,39 28,45 l 28,45 9,54 7,56 a 46,40 45,55 55,55
ab-wheel|@floor h 44,29 t 37,36 21,39 l 21,39 18,55 5,55 a 37,37 46,44 53,51 u 54,53
russian-twist-bodyweight|@floor h 17,22 t 20,32 28,51 l 28,51 43,39 57,45 a 21,33 28,41 38,33 y 28,20 38,17 47,23
lying-neck-curls-weighted|@lie a 19,38 26,44 32,40 u 9,26 y 20,28 22,20 17,13
lying-neck-extension-weighted|p 16,46 42,46 m 20,49 20,59 m 38,49 38,59 h 9,34 t 18,38 36,38 l 36,38 48,40 58,40 a 20,39 17,49 u 9,24 y 20,30 21,21 16,14
kelso-shrug-cable|m 60,8 60,59 o 59,33 p 8,48 26,48 m 17,51 17,59 h 19,14 t 19,24 20,42 l 20,42 36,37 48,47 50,42 m 52,38 52,54 a 20,25 30,29 40,33 c 42,33 59,33 g 42,28 42,38 y 36,20 27,20
kelso-shrug-dumbbell|@sup a 40,21 41,33 41,44 d 41,47,0 y 31,22 24,14
kelso-shrug-machine|p 32,24 32,35 @sitn s 50,30 a 24,23 35,24 46,25 g 47,19 47,31 y 41,14 32,14
keenan-flap-frontal|m 59,3 59,59 o 58,6 c 57,7 47,14 @front a 26,19 20,28 25,34 a 38,19 48,13 39,5 g 45,10 50,17 y 54,24 48,32
keenan-flap-sagittal|@towR c 56,8 37,14 @sideL a 24,19 36,14 30,5 g 34,9 39,18 y 46,20 44,31
cross-body-lat-pull-around|@towL c 9,8 20,14 @front a 26,19 22,28 27,34 a 38,19 30,14 20,14 g 18,10 22,18 y 45,15 53,22 52,32
lat-prayer|@towR c 56,8 49,18 h 38,21 t 33,28 18,33 l 18,33 23,45 19,57 24,57 a 33,28 42,24 49,18 g 46,14 52,21 y 55,28 49,40
single-arm-frontal-plane-pulldown|c 50,0 50,8 @sitf a 26,26 21,33 24,40 a 38,26 49,21 50,9 g 45,8 55,8 y 58,14 58,25
sagittal-plane-lat-row|m 60,3 60,59 o 59,12 p 8,48 26,48 m 17,51 17,59 h 19,14 t 19,24 20,42 l 20,42 35,41 36,57 41,57 a 20,25 13,37 28,34 c 30,33 59,13 g 28,29 32,37
upper-back-row-chest-supported-machine|p 32,28 32,39 @sitn s 50,30 a 24,23 9,24 36,24 g 38,18 38,30
katana-extension|@two o 6,42 o 58,42 c 7,42 51,6 c 57,42 13,6 @up a 26,26 17,17 13,6 a 38,26 47,17 51,6
cross-cable-triceps-pushdown|@two o 6,7 o 58,7 c 7,8 50,39 c 57,8 14,39 @front a 26,19 20,29 14,39 a 38,19 44,29 50,39
cuffed-single-arm-triceps-extension|@towL c 9,8 50,36 @front a 26,19 18,26 26,32 a 38,19 42,29 52,37 g 46,37 51,31 y 58,20 59,31
jm-press-barbell|@lie a 19,37 30,27 19,20 w 17,17
jm-press-smith-machine|m 17,2 17,59 @lie a 19,37 30,27 19,20 w 17,17
bayesian-curl-cable|@lowL c 8,53 42,27 h 36,8 t 35,18 34,35 l 34,35 40,45 38,57 43,57 k 34,35 30,46 24,56 a 34,19 28,31 42,27 g 41,22 44,31
preacher-hammer-curl-dumbbell|@pre a 20,22 36,32 44,20 d 45,18,80
single-arm-preacher-curl-cable|@pre m 60,3 60,59 o 59,54 a 20,22 36,32 44,20 c 58,54 46,18 g 42,16 49,20
cuffed-lateral-raise-cable|@mastL o 7,36 c 9,36 50,20 @front a 38,19 47,20 57,20 a 26,19 18,26 26,32 g 50,15 50,25
lying-incline-lateral-raise-dumbbell|@inc a 18,30 29,24 40,19 d 43,18,70 y 44,34 48,26
super-rom-lateral-raise|@up a 26,26 19,16 15,5 a 38,26 45,16 49,5 d 15,5,20 d 49,5,160 y 14,38 6,28 6,16 y 50,38 58,28 58,16
lu-raise|@up a 26,26 16,19 9,10 a 38,26 48,19 55,10 u 8,8 u 56,8 y 13,38 7,30 y 51,38 57,30
y-raise-cable|@two o 6,54 o 58,54 c 7,53 51,7 c 57,53 13,7 @up a 26,26 19,17 13,7 a 38,26 45,17 51,7 y 9,28 7,18 y 55,28 57,18
cuffed-rear-delt-fly-cable|@mastL o 7,10 c 9,10 50,20 @front a 38,19 47,21 57,22 a 26,19 18,26 26,32 g 49,16 50,26 y 52,12 59,14
single-arm-reverse-pec-deck|m 6,4 58,4 m 32,4 32,10 @sitf a 26,26 21,33 24,40 a 38,26 48,26 56,26 g 57,19 57,33 y 47,17 55,14
cuffed-chest-fly-cable|@mastL o 7,22 c 9,22 17,23 @front a 38,19 45,27 38,32 a 26,19 16,23 12,12 g 17,17 18,28 y 14,36 22,41 31,41
costal-press-cable|@towL c 9,8 50,33 @side a 32,19 40,26 50,33 g 48,37 53,29
clavicular-press-cable|@lowL c 9,53 51,11 @side a 32,19 42,18 51,12 g 48,7 54,15
larsen-press-barbell|p 8,46 40,46 m 14,49 14,59 m 34,49 34,59 h 9,36 t 17,38 34,39 l 34,39 46,38 58,38 59,33 a 19,37 22,26 22,17 w 22,13
deficit-push-up|@floor p 40,53 54,53 h 56,31 t 48,37 28,45 l 28,45 9,54 7,56 a 47,38 38,35 46,49
b-stance-romanian-deadlift|h 48,15 t 41,21 22,31 k 22,31 20,46 8,54 11,57 l 22,31 30,43 28,57 33,57 a 40,22 39,33 38,42 d 38,45,0
stiff-leg-deadlift-smith-machine|m 38,2 38,59 h 50,30 t 42,30 22,27 l 22,27 23,42 23,57 28,57 a 41,31 40,40 38,49 w 38,50
45-degree-hip-extension-glute-bias|m 8,59 46,59 m 24,59 33,46 m 14,59 18,46 p 26,44 35,39 l 11,55 32,35 t 32,35 46,41 h 49,50 a 45,42 40,48 49,43 g 14,47 19,52 y 56,40 58,30 53,22
deficit-reverse-lunge-smith-machine|m 30,2 30,59 p 36,58 52,58 h 37,8 t 31,18 28,33 k 28,33 23,49 9,56 l 28,33 43,36 42,53 47,53 a 31,19 39,24 34,15 w 28,14
reclined-leg-extension-machine|p 5,29 19,45 32,45 m 24,48 24,59 m 12,59 46,59 h 8,19 t 13,27 25,39 l 25,39 39,39 56,32 58,27 a 14,28 16,40 23,42 u 50,29 m 36,45 52,40
sissy-squat|@floor h 9,17 t 14,24 29,40 l 29,40 44,45 32,54 36,57 a 15,25 24,22 34,21 u 37,21
cuffed-hip-flexor-raise-cable|@lowL c 9,53 43,45 h 32,8 t 32,18 31,35 k 31,35 31,46 31,57 36,57 l 31,35 46,32 45,45 50,46 a 32,19 38,27 32,33 g 41,40 49,42 y 56,40 56,29
lengthened-partial-calf-raise|m 16,4 16,59 m 16,12 26,12 h 32,8 t 32,18 32,34 l 32,34 33,45 30,57 38,52 p 38,57 50,57 g 26,14 38,14 a 32,19 40,24 38,15 y 50,34 50,46
tibialis-raise|m 14,2 14,59 @floor h 21,9 t 20,19 21,35 l 21,35 27,46 33,56 38,50 a 21,20 24,29 21,36 y 46,55 47,43
wrist-curl-cable|@lowR c 56,53 48,36 @sitn a 24,23 28,34 44,36 g 46,31 50,39 y 54,31 53,23 47,20
wrist-extension-cable|@lowR c 56,53 48,34 @sitn a 24,23 28,34 44,34 g 50,30 46,39 y 47,22 53,23 55,30
`;

/** Rysunek dla własnych ćwiczeń, które go nie mają: typowy ruch na tę partię. */
const BY_MUSCLE: Record<Muscle, string> = {
  chest: 'chest-press-machine', upperBack: 'seated-row-machine', lats: 'lat-pulldown-cable', traps: 'shrug-dumbbell', lowerBack: 'back-extension-hyperextension',
  frontDelts: 'shoulder-press-dumbbell', sideDelts: 'lateral-raise-dumbbell', rearDelts: 'rear-delt-reverse-fly-machine', biceps: 'bicep-curl-dumbbell', triceps: 'triceps-pushdown',
  forearms: 'seated-wrist-extension-barbell', quads: 'squat-barbell', hamstrings: 'seated-leg-curl-machine', glutes: 'hip-thrust-barbell', adductors: 'hip-adduction-machine',
  abductors: 'hip-abduction-machine', calves: 'standing-calf-raise-machine', abs: 'crunch', neck: 'lying-neck-curls-weighted', hipFlexors: 'hanging-knee-raise', tibialis: 'tibialis-raise',
};

const table = (t: string) => new Map(t.trim().split('\n').map((l) => l.split('|') as [string, string]));
const bases = table(BASES), figures = table(FIGURES);

export type Part = { kind: string; pts: number[][] };
const cache = new Map<string, Part[]>();
export const hasFigure = (id: string) => figures.has(id);

export function figure(ex: Pick<Exercise, 'id' | 'primary'>): Part[] {
  const id = figures.has(ex.id) ? ex.id : BY_MUSCLE[ex.primary];
  const known = cache.get(id);
  if (known) return known;
  const words = figures.get(id)!.replace(/@(\w+)/g, (_, b: string) => bases.get(b)!).split(' ');
  const parts: Part[] = [];
  for (const w of words)
    if (/^[a-zA-Z]$/.test(w)) parts.push({ kind: w, pts: [] });
    else parts.at(-1)!.pts.push(w.split(',').map(Number));
  cache.set(id, parts);
  return parts;
}
