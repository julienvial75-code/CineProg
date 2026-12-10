"""Fabrique les cinq sons de l'écran d'ouverture (web/sons/ouverture-<décor>.mp3).

Calés sur l'animation de web/ouverture.js (instants en secondes depuis le début de l'ouverture) :
  - Thriller, Science-fiction, Fantasy : la lame descend de 0,42 s à 1,77 s, la coupe est faite vers 1,02 s ;
  - Western : le revolver arrive vers 0,2-0,72 s, le coup part à 0,82 s ;
  - Noël : les ciseaux arrivent de 0,25 à 0,65 s, puis quatre coups (fermés à 0,76 / 0,98 / 1,20 / 1,42 s), coupe faite à 1,42 s ;
  - Nouvel an : la fusée part à 0,38 s, coupe le logo vers 0,93 s et éclate à 1,12 s ; second bouquet à 1,24 s ;
  - Lumière 1895 : le train part du fond de l'image à 0,3 s, entame le logo vers 1,1 s, le coupe à 1,28 s et nous passe dessus ;
    le carton « le cinéma a … ans » vient vers 1,6 s.
  - Décors d'un jour (10 décembre 2026) : galette des rois (coupe ~1,02 s, couronne ~1,9 s), marmotte (jaillit ~0,45 s,
    coupe ~0,76 s, 6:00 à ~1,7 s), Chandeleur (crêpe lancée ~0,48 s, coupe ~0,78 s, retombe ~1,82 s), Saint-Valentin
    (flèche ~0,7 s, coupe ~0,83 s), May the 4th (vitesse lumière 0,1-0,9 s, lame allumée ~0,82 s, coupe ~1,01 s, éteinte ~2,05 s),
    Retour vers le futur (foudre ~1,0 s, coupe ~1,13 s), Halloween (faux, coupe ~0,94 s).
L'écran se ferme en fondu de 2,6 à 3 s : chaque son dure 3 s.

D'où viennent les sons :
  - Thriller : vrais violons, échantillons de la banque GeneralUser GS v1.471 de S. Christian Collins
    (licence : utilisation libre, y compris commerciale, modification permise ; voir web/sons/LISEZMOI.txt).
    Le script la télécharge depuis le registre npm (paquet « generaluser »).
  - Science-fiction, Western, Fantasy, Noël, Nouvel an et les décors d'un jour : entièrement synthétisés ici (aucun
    enregistrement extérieur ; les airs sont originaux, rien n'est repris des films).
  - Lumière 1895 : projecteur, train et sifflet synthétisés ; le piano (« Joyeux anniversaire », air du domaine public)
    joue les échantillons de piano de la même banque GeneralUser GS.

Usage : python3 outils/sons/fabriquer_sons.py   (numpy, scipy et ffmpeg nécessaires)
"""
import io, os, subprocess, sys, tarfile, tempfile, urllib.request, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

sys.path.insert(0, os.path.dirname(__file__))
from sf2 import lire

SR = 44100
DUREE = 3.0
RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SORTIE = os.path.join(RACINE, "web", "sons")
rng = np.random.default_rng(7)

def silence(d=DUREE): return np.zeros((int(SR * d), 2))
def t_(n): return np.arange(n) / SR
def filtre(x, kind, f, ordre=2):
    sos = butter(ordre, f, btype=kind, fs=SR, output="sos")
    return sosfilt(sos, x, axis=0)
def place(dest, son, debut, gain=1.0, pan=0.0):
    """ajoute un son mono (ou stéréo) à l'instant debut (s), pan de -1 (gauche) à 1 (droite)"""
    if son.ndim == 1:
        g, d = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        son = np.stack([son * g, son * d], axis=1) * np.sqrt(2)
    i = int(debut * SR)
    n = min(len(son), len(dest) - i)
    if n > 0: dest[i:i + n] += son[:n] * gain
def reverb(x, t60=1.6, melange=0.3, couleur=6000):
    n = int(SR * t60)
    ir = rng.standard_normal((n, 2)) * np.exp(-6.9 * t_(n) / t60)[:, None]
    ir = filtre(ir, "lowpass", couleur)
    ir[:int(.012 * SR)] = 0                       # petit retard avant les réflexions
    ir /= np.sqrt((ir ** 2).sum(axis=0))
    mouille = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], axis=1)
    return x * (1 - melange) + mouille * melange
def enveloppe(n, attaque, chute, tenue=None):
    e = np.ones(n)
    a = max(1, int(attaque * SR)); e[:a] = np.linspace(0, 1, a)
    if tenue is not None:
        k = int(tenue * SR)
        if k < n: e[k:] *= np.exp(-(t_(n - k)) / chute)
    else:
        e *= np.exp(-t_(n) / chute)
    return e
def fondu_final(x, debut=2.55, fin=3.0):
    a, b = int(debut * SR), int(fin * SR)
    x[a:b] *= np.linspace(1, 0, b - a)[:, None] ** 1.5
    x[b:] = 0
    return x

# ---------------- Thriller : violons grinçants (vrais échantillons) ----------------
def banque():
    cache = os.path.join(tempfile.gettempdir(), "GeneralUser.sf2")
    if not os.path.exists(cache):
        url = "https://registry.npmjs.org/generaluser/-/generaluser-1.47.1.tgz"
        with urllib.request.urlopen(url) as r, tarfile.open(fileobj=io.BytesIO(r.read())) as tar:
            open(cache, "wb").write(tar.extractfile("package/GeneralUser.sf2").read())
    d, (o, _), echantillons = lire(cache)
    def prendre(nom):
        e = next(e for e in echantillons if e["nom"] == nom)
        pcm = np.frombuffer(d, dtype="<i2", count=e["fin"] - e["debut"], offset=o + 2 * e["debut"]).astype(float) / 32768
        return pcm, e["rate"], e["pitch"]
    return prendre

def jouer(echantillon, note, duree, glisse=0.0, vibrato=0.0):
    """lit l'échantillon à la hauteur « note » (MIDI) pendant duree, avec une glissade finale de glisse demi-tons"""
    pcm, sr, base = echantillon
    n = int(duree * SR)
    t = t_(n)
    demi = note - base + glisse * np.clip((t - duree * .45) / (duree * .55), 0, 1) ** 2 + vibrato * np.sin(2 * np.pi * 7.5 * t)
    pas = 2 ** (demi / 12) * sr / SR
    pos = np.cumsum(pas)
    pos = pos[pos < len(pcm) - 1]
    return np.pad(np.interp(pos, np.arange(len(pcm)), pcm), (0, n - len(pos)))

def thriller(prendre):
    archet = prendre("VlnStrike-G6")           # attaque d'archet sèche
    violon = prendre("Violin-D#6")
    out = silence()
    # coups d'archet stridents, en grappe dissonante (demi-tons serrés), comme un cri ; le plus fort sur la coupe
    coups = [(0.46, 0.11, .5, -.6), (0.64, 0.11, .6, -.8), (0.82, 0.11, .7, -1.0), (0.98, 0.70, 1.0, -5.0), (1.50, 0.11, .45, -.8), (1.70, 0.40, .5, -3.0)]
    for i, (quand, duree, gain, glisse) in enumerate(coups):
        for j, (note, pan) in enumerate([(91, -.45), (92, .45), (90.6, 0)]):
            corps = jouer(violon, note + (i % 2) * .3, duree, glisse, vibrato=.18)
            corps *= enveloppe(len(corps), .003, .025 if duree < .3 else .15, tenue=duree * .6)
            frappe = jouer(archet, note, .16) * enveloppe(int(.16 * SR), .001, .05)
            frappe = np.pad(frappe, (0, max(0, len(corps) - len(frappe))))[:len(corps)]
            son = np.tanh(2.2 * (corps * 1.4 + frappe * .9)) * .5   # un peu saturé : ça grince
            place(out, son, quand + j * .006, gain * .55, pan)
        # frottement d'archet (souffle aigu)
        n = int(duree * SR)
        souffle = filtre(rng.standard_normal(n), "bandpass", [3000, 9000]) * enveloppe(n, .003, .06, tenue=duree * .4) * .05
        place(out, souffle, quand, gain)
    out = filtre(out, "highpass", 180)
    return fondu_final(reverb(out, 1.3, .22, 7000))

# ---------------- Science-fiction : lame d'énergie (synthèse) ----------------
def scie(f, t):
    phase = np.cumsum(f) / SR
    return 2 * (phase % 1) - 1

def sf():
    n = int(DUREE * SR); t = t_(n)
    # passage de la lame : la plus proche au moment de la coupe (1,0 s), effet Doppler et souffle
    proche = np.exp(-((t - 1.0) / .28) ** 2)
    doppler = 1 + .10 * np.tanh((1.0 - t) / .18) * np.exp(-((t - 1.0) / .6) ** 2)
    allumage = np.clip((t - .28) / .22, 0, 1)                       # la lame s'allume juste avant d'entrer
    extinction = np.clip((2.35 - t) / .5, 0, 1) ** 2
    f0 = 86 * doppler * (0.75 + .25 * allumage)
    bourdon = .55 * scie(f0, t) + .45 * scie(f0 * 1.007 + .8, t) + .25 * np.sin(2 * np.pi * np.cumsum(f0 * 2) / SR)
    bourdon = np.tanh(1.8 * bourdon)
    bourdon = filtre(bourdon, "lowpass", 1400) * .35 + filtre(bourdon, "bandpass", [1500, 4500]) * .12 * (.3 + proche)
    niveau = allumage * extinction * (.35 + .9 * proche)
    souffle = filtre(rng.standard_normal(n), "bandpass", [500, 2500]) * proche ** 1.5 * .35
    grain = filtre(rng.standard_normal(n), "highpass", 5000) * (rng.random(n) < .015) * .3 * (proche > .2)
    mono = bourdon * niveau + souffle + grain
    out = np.zeros((n, 2))
    pan = np.clip((t - 1.0) * 1.2, -.6, .6)                            # passe de gauche à droite
    out[:, 0] = mono * np.cos((pan + 1) * np.pi / 4) * 1.4
    out[:, 1] = mono * np.sin((pan + 1) * np.pi / 4) * 1.4
    # la coupe : grésillement électrique
    m = int(.55 * SR); tt = t_(m)
    gres = filtre(rng.standard_normal(m), "highpass", 2500) * (rng.random(m) < .25) * np.exp(-tt / .12)
    gres += np.sin(2 * np.pi * 2300 * tt + 3 * np.sin(2 * np.pi * 37 * tt)) * np.exp(-tt / .06) * .4
    place(out, gres, 1.0, .55)
    # allumage : montée « vrmm »
    m = int(.4 * SR); tt = t_(m)
    monte = scie(np.linspace(40, 90, m), tt) * np.sin(np.pi * tt / .4) * .25
    place(out, filtre(monte, "lowpass", 900), .26, .9, -.5)
    return fondu_final(reverb(out, 1.2, .2, 5000))

# ---------------- Western : coup de revolver et ricochet (synthèse) ----------------
def western():
    out = silence()
    # chien qu'on arme : deux petits clics métalliques
    for quand, f in [(.52, 3200), (.60, 2400)]:
        m = int(.03 * SR)
        clic = filtre(rng.standard_normal(m), "bandpass", [f, f * 2.2]) * np.exp(-t_(m) / .004)
        place(out, clic, quand, .5, .2)
    # le coup : claquement, souffle et grave
    tir = .82
    m = int(.6 * SR); tt = t_(m)
    claque = rng.standard_normal(m) * np.exp(-tt / .012)
    corps = filtre(rng.standard_normal(m), "lowpass", 2500) * np.exp(-tt / .07)
    grave = np.sin(2 * np.pi * (55 + 90 * np.exp(-tt / .03)) * tt) * np.exp(-tt / .16)
    coup = np.tanh(2.5 * (claque * .8 + corps * .9 + grave * 1.3)) * .9
    place(out, coup, tir, 1.0, 0)
    # écho dans le canyon
    for retard, g, pan in [(.32, .28, -.6), (.61, .15, .6), (.95, .07, -.3)]:
        place(out, filtre(coup, "lowpass", 1800 - retard * 900), tir + retard, g, pan)
    # le ricochet : « piiou » qui file
    ric = tir + .05
    m = int(.65 * SR); tt = t_(m)
    f = 3400 * np.exp(-tt / .55) + 900
    f *= 1 + .02 * np.sin(2 * np.pi * 31 * tt)
    siffle = np.sin(2 * np.pi * np.cumsum(f) / SR)
    siffle += .3 * filtre(rng.standard_normal(m), "bandpass", [1500, 6000])
    siffle *= np.minimum(tt / .01, 1) * np.exp(-tt / .22)
    out_r = np.stack([siffle * np.linspace(.4, 1.0, m), siffle * np.linspace(1.0, .3, m)], axis=1)
    place(out, out_r, ric, .35)
    return fondu_final(reverb(out, 2.2, .3, 4500))

# ---------------- Fantasy : épée qui fend l'air et chante (synthèse) ----------------
def fantasy():
    n = int(DUREE * SR); t = t_(n)
    out = silence()
    # la lame fend l'air : souffle dont la hauteur suit sa vitesse apparente
    proche = np.exp(-((t - .98) / .22) ** 2)
    bruit = rng.standard_normal(n)
    souffle = filtre(bruit, "bandpass", [400, 1800]) * proche * .5 + filtre(bruit, "bandpass", [1800, 5000]) * proche ** 2 * .25
    place(out, souffle, 0, 1.0, -.2)
    # le tranchant : frottement de métal, puis le « shiing » qui résonne longtemps (modes d'une barre d'acier)
    coupe = 1.0
    m = int(.18 * SR); tt = t_(m)
    raclement = filtre(rng.standard_normal(m), "bandpass", [4000, 11000]) * np.sin(np.pi * tt / .18) ** 2 * .25
    place(out, raclement, coupe - .12, 1.0)
    m = int(1.9 * SR); tt = t_(m)
    chant = np.zeros(m)
    for rapport, g, dec in [(1, 1, 1.4), (2.76, .7, .9), (5.40, .45, .55), (8.93, .3, .35), (13.3, .15, .2)]:
        for desaccord in (1, 1.0035):
            chant += g * np.sin(2 * np.pi * 1180 * rapport * desaccord * tt + rng.random() * 6) * np.exp(-tt / dec)
    chant *= np.minimum(tt / .004, 1) * .12
    place(out, chant, coupe, 1.0, .15)
    # étincelles dorées : quelques tintements aigus
    for k in range(6):
        quand = coupe + .05 + k * .09 + rng.random() * .05
        m = int(.5 * SR); tt = t_(m)
        f = 2600 + rng.random() * 2600
        tinte = (np.sin(2 * np.pi * f * tt) + .4 * np.sin(2 * np.pi * f * 2.4 * tt)) * np.exp(-tt / .12) * .05
        place(out, tinte, quand, 1.0, rng.uniform(-.7, .7))
    return fondu_final(reverb(out, 2.0, .3, 8000))

# ---------------- Noël : grelots de traîneau, coups de ciseaux dans le papier cadeau, carillon (synthèse) ----------------
def grelot(f0, gain):
    """un petit grelot : partiels inharmoniques aigus qui s'éteignent vite, et le choc de la bille"""
    m = int(.25 * SR); tt = t_(m)
    x = np.zeros(m)
    for rapport, g, dec in [(1, 1, .09), (1.47, .6, .07), (2.09, .45, .05), (2.56, .3, .04)]:
        x += g * np.sin(2 * np.pi * f0 * rapport * tt + rng.random() * 6) * np.exp(-tt / dec)
    x += filtre(rng.standard_normal(m), "highpass", 5000) * np.exp(-tt / .004) * .6
    return x * np.minimum(tt / .001, 1) * gain

def secousse(out, quand, force, pan):
    """une secousse de la ceinture de grelots : une dizaine de grelots presque ensemble"""
    for _ in range(9):
        place(out, grelot(rng.uniform(2600, 5200), force * rng.uniform(.4, 1)), quand + rng.uniform(0, .045), 1.0, pan + rng.uniform(-.35, .35))

def noel():
    out = silence()
    # les grelots approchent avec les ciseaux, sonnent fort à la coupe, puis s'éloignent
    pas = .135
    for k in range(int(2.7 / pas)):
        q = .02 + k * pas
        force = np.interp(q, [0, .6, 1.4, 1.6, 2.7], [.10, .22, .28, .20, .06])
        secousse(out, q, force * (1.25 if k % 2 == 0 else .8), np.interp(q, [0, 1.4, 2.7], [-.5, 0, .5]))
    # quatre coups de ciseaux : la lame glisse (souffle aigu qui monte), « clac » métallique, le papier qui cède
    for i, clac in enumerate([.76, .98, 1.20, 1.42]):
        m = int(.07 * SR); tt = t_(m)
        glisse = filtre(rng.standard_normal(m), "bandpass", [2500, 9000]) * (tt / .07) ** 2 * .35
        place(out, glisse, clac - .07, 1.0, .1)
        m = int(.12 * SR); tt = t_(m)
        choc = filtre(rng.standard_normal(m), "highpass", 3000) * np.exp(-tt / .003)
        anneau = (np.sin(2 * np.pi * 5200 * tt) + .7 * np.sin(2 * np.pi * 7900 * tt) + .4 * np.sin(2 * np.pi * 3100 * tt)) * np.exp(-tt / .03) * .35
        place(out, choc * .9 + anneau, clac, .9 + .1 * i, .1)
        m = int(.09 * SR); tt = t_(m)
        papier = filtre(rng.standard_normal(m), "bandpass", [700, 3200]) * np.exp(-tt / .025) * .5
        place(out, papier, clac - .01, 1.0, 0)
    # la coupe faite : carillon qui monte (sol, do, mi, sol, do), lames de célesta
    coupe = 1.45
    for j, f in enumerate([1568, 2093, 2637, 3136, 4186]):
        m = int(1.3 * SR); tt = t_(m)
        note = (np.sin(2 * np.pi * f * tt) + .25 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt / .08) + .08 * np.sin(2 * np.pi * f * 5.4 * tt) * np.exp(-tt / .04))
        note *= np.minimum(tt / .002, 1) * np.exp(-tt / (.55 - j * .05)) * .16
        place(out, note, coupe + j * .075, 1.0, -.4 + j * .2)
    # et une cloche grave, douce, sous le carillon
    m = int(1.6 * SR); tt = t_(m)
    cloche = sum(g * np.sin(2 * np.pi * 523.25 * r * tt) * np.exp(-tt / d) for r, g, d in [(1, 1, .9), (2, .5, .6), (2.4, .35, .5), (3, .25, .4), (4.2, .15, .3)])
    place(out, cloche * np.minimum(tt / .003, 1) * .09, coupe, 1.0, 0)
    return fondu_final(reverb(out, 2.0, .3, 9000))

# ---------------- Nouvel an : la fusée siffle en montant, le feu d'artifice éclate et crépite, la foule applaudit (synthèse) ----------------
def boum(force):
    """une détonation de feu d'artifice : claquement, souffle grave, longue queue sourde"""
    m = int(1.4 * SR); tt = t_(m)
    claque = filtre(rng.standard_normal(m), "lowpass", 4000) * np.exp(-tt / .015)
    souffle = filtre(rng.standard_normal(m), "lowpass", 600) * np.exp(-tt / .25)
    grave = np.sin(2 * np.pi * (45 + 60 * np.exp(-tt / .05)) * tt) * np.exp(-tt / .3)
    return np.tanh(2.2 * (claque * .9 + souffle * 1.2 + grave * 1.1)) * force

def nouvelan():
    out = silence()
    # départ de la mèche : souffle qui s'allume
    m = int(.12 * SR); tt = t_(m)
    place(out, filtre(rng.standard_normal(m), "bandpass", [800, 5000]) * np.minimum(tt / .01, 1) * np.exp(-tt / .05) * .5, .36, 1.0, 0)
    # la fusée siffle en montant (0,38 → 1,12 s) : sifflement qui grimpe, chuintement de la poudre
    depart, eclat = .38, 1.12
    m = int((eclat - depart) * SR); tt = t_(m)
    f = 900 + 2600 * (tt / tt[-1]) ** 1.4
    siffle = np.sin(2 * np.pi * np.cumsum(f) / SR) * (.35 + .65 * tt / tt[-1])
    chuinte = filtre(rng.standard_normal(m), "bandpass", [2000, 8000]) * .45
    fusee = (siffle * .55 + chuinte) * np.minimum(tt / .04, 1)
    place(out, np.stack([fusee * np.linspace(.9, .6, m), fusee * np.linspace(.6, .9, m)], axis=1), depart, .5)
    # deux bouquets : le grand puis l'écho plus aigu
    place(out, boum(1.0), eclat, 1.0, 0)
    place(out, filtre(boum(.55), "highpass", 300), eclat + .12, 1.0, .4)
    # le crépitement de la pluie d'or : mille petits pétards
    for _ in range(170):
        q = eclat + .15 + rng.gamma(2.0, .28)
        if q > 2.7: continue
        m = int(.02 * SR); tt = t_(m)
        crac = filtre(rng.standard_normal(m), "highpass", 2500) * np.exp(-tt / .0025)
        place(out, crac, q, rng.uniform(.08, .25) * np.interp(q, [1.2, 2.7], [1, .3]), rng.uniform(-.8, .8))
    # quelques notes scintillantes, comme le verre qui tinte au moment de trinquer
    for j, fr in enumerate([2637, 3520, 3136, 4186]):
        m = int(.8 * SR); tt = t_(m)
        verre = (np.sin(2 * np.pi * fr * tt) + .3 * np.sin(2 * np.pi * fr * 2.32 * tt) * np.exp(-tt / .06)) * np.minimum(tt / .002, 1) * np.exp(-tt / .35) * .1
        place(out, verre, eclat + .25 + j * .11, 1.0, -.5 + j * .33)
    return fondu_final(reverb(out, 2.4, .3, 7000))

# ---------------- Lumière 1895 : le projecteur cliquette, le train arrive en gare, siffle et passe ; un piano de cinéma muet joue « Joyeux anniversaire » ----------------
def piano_note(prendre, note, duree, force):
    """une note du piano « bastringue » des cinémas muets : deux cordes à peine désaccordées"""
    echantillons = [(48, "Grand Piano-C3"), (53, "Grand Piano-F3"), (60, "Grand Piano-C4"), (66, "Grand Piano-F#4"), (72, "Grand Piano-C5"), (81, "Grand Piano-A5")]
    nom = min(echantillons, key=lambda e: abs(e[0] - note))[1]
    e = prendre(nom)
    a = jouer(e, note - .07, duree) + jouer(e, note + .09, duree) * .8
    return a * enveloppe(len(a), .002, .12, tenue=max(.01, duree - .12)) * force

def lumiere(prendre):
    out = silence()
    # le projecteur à manivelle : un cliquetis mécanique à 16 images par seconde, du début à la fin, et un léger ronflement
    for k in range(int(DUREE * 16)):
        m = int(.012 * SR); tt = t_(m)
        clic = filtre(rng.standard_normal(m), "bandpass", [1500, 6000]) * np.exp(-tt / .0025)
        place(out, clic, k / 16 + rng.uniform(-.003, .003), .3 if k % 2 else .45, .35)
    n = len(out); tt = t_(n)
    ronron = filtre(rng.standard_normal(n), "bandpass", [90, 400]) * (.04 + .015 * np.sin(2 * np.pi * 8 * tt))
    place(out, ronron, 0, 1.0, .3)
    # le train approche (0,3 → 1,28 s) : des coups de vapeur de plus en plus rapprochés et forts, puis il passe
    depart, coupe = .3, 1.28
    q, ecart = depart, .2
    while q < coupe + .35:
        proche = np.clip((q - depart) / (coupe - depart), 0, 1.2)
        m = int(.16 * SR); tt = t_(m)
        chuff = filtre(rng.standard_normal(m), "bandpass", [150, 2200]) * np.exp(-tt / .045) * np.minimum(tt / .006, 1)
        place(out, chuff, q, .12 + .55 * proche ** 2, (proche - .5) * .3)
        q += ecart; ecart = max(.065, ecart * .86)
    # le grondement des roues sur les rails, qui enfle jusqu'au passage
    m = int(1.6 * SR); tt = t_(m)
    env = np.interp(tt, [0, coupe - depart - .05, coupe - depart + .1, 1.6], [0, 1, .7, 0]) ** 1.5
    roues = filtre(rng.standard_normal(m), "lowpass", 260) * env * (1 + .5 * np.sign(np.sin(2 * np.pi * 9 * tt)))
    place(out, roues, depart, .55, 0)
    # le sifflet à vapeur, deux tons, de plus en plus près (et un peu plus aigu en approchant)
    debut, fin = .78, 1.36
    m = int((fin - debut) * SR); tt = t_(m)
    monte = 1 + .03 * tt / tt[-1]
    sifflet = sum(np.sin(2 * np.pi * np.cumsum(f * monte * h) / SR) / h ** 1.5 for f in (622, 740) for h in (1, 2, 3))
    sifflet += filtre(rng.standard_normal(m), "bandpass", [500, 2500]) * .4
    sifflet *= np.minimum(tt / .05, 1) * np.minimum((tt[-1] - tt) / .08, 1) * (.35 + .65 * tt / tt[-1])
    place(out, sifflet, debut, .16, 0)
    # au passage : un souffle qui balaie de gauche à droite
    m = int(.7 * SR); tt = t_(m)
    souffle = filtre(rng.standard_normal(m), "bandpass", [300, 5000]) * np.exp(-((tt - .12) / .12) ** 2)
    place(out, np.stack([souffle * np.linspace(1, .3, m), souffle * np.linspace(.3, 1, m)], axis=1), coupe - .1, .5)
    # le piano du cinéma muet : « Joyeux anniversaire », premier vers (air du domaine public), sol sol la sol do si
    noire = .2
    melodie = [(67, .75), (67, .25), (69, 1), (67, 1), (72, 1), (71, 2.2)]
    q = 1.52
    for note, d in melodie:
        place(out, piano_note(prendre, note, d * noire + .15, .5), q, 1.0, .1)
        q += d * noire
    # la main gauche : do (basse, accord) puis sol septième sous le si
    for quand, notes in [(1.52, [48]), (1.72, [55, 60, 64]), (1.92, [48]), (2.12, [55, 60, 64]), (2.32, [43]), (2.52, [55, 59, 65])]:
        for nn in notes:
            place(out, piano_note(prendre, nn, .35 if len(notes) > 1 else .4, .22 if len(notes) > 1 else .35), quand, 1.0, -.15)
    out = filtre(out, "highpass", 70)
    out = filtre(out, "lowpass", 7000)      # un peu « vieux disque »
    return fondu_final(reverb(out, 1.4, .25, 6000))

# ---------------- Décors d'un jour (10 décembre 2026) : tout est synthétisé ici ----------------
def note_cuivre(f, duree, force=1.0):
    """une note de trompette de fanfare : dents de scie filtrées qui s'ouvrent à l'attaque, léger vibrato"""
    n = int(duree * SR); tt = t_(n)
    fr = f * (1 + .004 * np.sin(2 * np.pi * 5.5 * tt) * np.clip(tt / .15, 0, 1))
    x = scie(fr, tt) + .5 * scie(fr * 1.003, tt)
    ouvert = filtre(x, "lowpass", min(9000, f * 6)) * np.minimum(tt / .02, 1)
    return np.tanh(1.6 * ouvert) * enveloppe(n, .015, .08, tenue=duree - .08) * force

def corde_pincee(f, duree, force=1.0, clarte=.996):
    """une corde pincée (harpe, Karplus-Strong)"""
    n = int(duree * SR); p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = clarte * .5 * (buf[i % p] + buf[(i + 1) % p])
    return out * force

def fanfare_notes(out, notes, debut, gain, pan=0.0):
    q = debut
    for f, d in notes:
        place(out, note_cuivre(f, d + .05), q, gain, pan)
        q += d
    return q

def rois():
    """Galette des rois : la lame croustille dans la pâte feuilletée, la fève tinte, petite fanfare royale"""
    out = silence()
    # la lame entre dans la galette (0,85 → 1,15 s) : craquements de pâte feuilletée
    for _ in range(70):
        q = rng.uniform(.82, 1.18)
        m = int(.02 * SR); tt = t_(m)
        place(out, filtre(rng.standard_normal(m), "bandpass", [1500, 7000]) * np.exp(-tt / .004), q, rng.uniform(.1, .35), rng.uniform(-.3, .3))
    # la fève de porcelaine : tintement, rebond
    for q, g in [(1.10, .5), (1.58, .35), (1.72, .2)]:
        m = int(.5 * SR); tt = t_(m)
        place(out, (np.sin(2 * np.pi * 3520 * tt) + .5 * np.sin(2 * np.pi * 5280 * tt)) * np.exp(-tt / .09) * g, q, .5, .3)
    # fanfare : sol do mi sol… do (trompettes), la couronne tombe sur la dernière note
    fanfare_notes(out, [(392, .12), (523.25, .12), (659.25, .12), (783.99, .3), (659.25, .12), (783.99, .7)], 1.05, .32, -.15)
    fanfare_notes(out, [(261.63, .12), (329.63, .12), (392, .12), (523.25, .3), (392, .12), (523.25, .7)], 1.05, .22, .15)
    m = int(1.2 * SR); tt = t_(m)
    place(out, filtre(rng.standard_normal(m), "lowpass", 200) * np.exp(-tt / .25) * .6, 1.88, 1.0, 0)    # timbale
    return fondu_final(reverb(out, 1.8, .3, 8000))

def marmotte():
    """Jour de la marmotte : vent d'hiver, la neige qui éclate quand elle jaillit, « pouic », le radio-réveil passe à 6:00 et sonne"""
    out = silence()
    n = len(out); tt = t_(n)
    vent = filtre(rng.standard_normal(n), "bandpass", [250, 1400]) * (.05 + .03 * np.sin(2 * np.pi * .4 * tt))
    place(out, vent, 0, 1.0, 0)
    # la neige éclate (0,45 s), la marmotte file vers le haut : petit glissando « pouic » qui monte
    m = int(.25 * SR); t2 = t_(m)
    place(out, filtre(rng.standard_normal(m), "bandpass", [600, 4000]) * np.exp(-t2 / .05) * .8, .44, 1.0, 0)
    m = int(.35 * SR); t2 = t_(m)
    f = 500 + 1300 * (t2 / t2[-1]) ** .6
    place(out, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(t2 / .01, 1) * np.exp(-t2 / .2) * .35, .5, 1.0, 0)
    # regarde à gauche, à droite : deux petits « hm » feutrés
    for q, pan in [(1.25, -.5), (1.48, .5)]:
        m = int(.12 * SR); t2 = t_(m)
        place(out, np.sin(2 * np.pi * 700 * t2) * np.sin(np.pi * t2 / .12) * .15, q, 1.0, pan)
    # le chiffre bascule (clac du radio-réveil) puis la sonnerie : bips aigus, encore et encore
    m = int(.05 * SR); t2 = t_(m)
    place(out, filtre(rng.standard_normal(m), "highpass", 1500) * np.exp(-t2 / .006), 1.70, .9, .2)
    for k in range(8):
        q = 1.76 + k * .12
        if (k // 2) % 2: continue
        m = int(.08 * SR); t2 = t_(m)
        bip = np.sign(np.sin(2 * np.pi * 2000 * t2)) * np.minimum(t2 / .003, 1) * np.minimum((t2[-1] - t2) / .003, 1)
        place(out, filtre(bip, "lowpass", 6000) * .18, q, 1.0, .2)
    return fondu_final(reverb(out, 1.2, .2, 7000))

def chandeleur():
    """Chandeleur : la poêle grésille, hop ! la crêpe s'envole en sifflant, retombe « flop », un accordéon joue (air original)"""
    out = silence()
    n = len(out); tt = t_(n)
    gres = filtre(rng.standard_normal(n), "bandpass", [2500, 9000]) * (.06 + .04 * rng.random(n) ** 8)
    place(out, gres * np.interp(tt, [0, .2, 2.4, 3], [0, 1, 1, .4]), 0, 1.0, -.2)
    # le coup de poignet : métal de la poêle, souffle de la crêpe qui monte puis redescend
    m = int(.15 * SR); t2 = t_(m)
    place(out, (np.sin(2 * np.pi * 380 * t2) + .6 * np.sin(2 * np.pi * 1130 * t2)) * np.exp(-t2 / .04) * .4, .44, 1.0, 0)
    m = int(1.3 * SR); t2 = t_(m)
    souffle = filtre(rng.standard_normal(m), "bandpass", [500, 2500]) * np.sin(np.pi * t2 / 1.3) ** 2 * (1 + .6 * np.sin(2 * np.pi * 6 * t2))
    place(out, souffle * .35, .48, 1.0, 0)
    # retombée dans la poêle : « flop » mat
    m = int(.2 * SR); t2 = t_(m)
    place(out, filtre(rng.standard_normal(m), "lowpass", 500) * np.exp(-t2 / .03) * 1.2, 1.82, 1.0, 0)
    # l'accordéon : deux anches légèrement désaccordées, petite phrase en sol majeur
    def anche(f, d):
        m = int(d * SR); t2 = t_(m)
        x = np.sign(np.sin(2 * np.pi * f * t2)) * .5 + np.sign(np.sin(2 * np.pi * f * 1.004 * t2)) * .6
        return filtre(x, "lowpass", 3200) * enveloppe(m, .03, .06, tenue=d - .06) * (1 + .15 * np.sin(2 * np.pi * 6 * t2))
    q = .9
    for f, d in [(392, .15), (493.88, .15), (587.33, .15), (783.99, .3), (739.99, .15), (783.99, .15), (880, .55)]:
        place(out, anche(f, d + .03) * .1, q, 1.0, .3)
        q += d
    for quand, f in [(.9, 196), (1.35, 293.66), (1.8, 196)]:      # la basse
        place(out, anche(f, .4) * .07, quand, 1.0, -.3)
    return fondu_final(reverb(out, 1.4, .25, 7000))

def valentin():
    """Saint-Valentin : battements de cœur, la flèche siffle et se plante, glissando de harpe et accord tendre"""
    out = silence()
    for q in [.05, .31, .95, 1.21]:
        for dq, g in [(0, 1), (.16, .7)]:
            m = int(.2 * SR); tt = t_(m)
            place(out, np.sin(2 * np.pi * (55 + 30 * np.exp(-tt / .02)) * tt) * np.exp(-tt / .06) * g * .7, q + dq, 1.0, 0)
    m = int(.3 * SR); tt = t_(m)
    place(out, filtre(rng.standard_normal(m), "bandpass", [1500, 6000]) * np.sin(np.pi * tt / .3) ** 3 * .5, .58, 1.0, 0)   # la flèche siffle
    m = int(.4 * SR); tt = t_(m)
    plante = filtre(rng.standard_normal(m), "lowpass", 900) * np.exp(-tt / .02) + np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / .12) * .5
    place(out, plante * .8, .83, 1.0, 0)
    # glissando de harpe en mi bémol majeur, puis accord
    gamme = [311.13, 349.23, 392, 415.3, 466.16, 523.25, 587.33, 622.25, 698.46, 783.99, 830.61, 932.33, 1046.5, 1174.66, 1244.51]
    for k, f in enumerate(gamme):
        place(out, corde_pincee(f, 1.6, .22), .88 + k * .035, 1.0, -.6 + k * .08)
    for f in (311.13, 392, 466.16, 622.25):
        place(out, corde_pincee(f, 1.4, .25, .997), 1.55, 1.0, 0)
    return fondu_final(reverb(out, 2.2, .32, 8000))

def etoiles():
    """May the 4th : passage en vitesse lumière (souffle qui monte), la lame s'allume (claquement + bourdon), vrombissements"""
    out = silence()
    m = int(.8 * SR); tt = t_(m)
    f = 200 + 2500 * (tt / tt[-1]) ** 2
    hyper = filtre(rng.standard_normal(m), "bandpass", [300, 6000]) * (tt / tt[-1]) ** 1.5 * .5 + np.sin(2 * np.pi * np.cumsum(f) / SR) * (tt / tt[-1]) ** 2 * .12
    place(out, hyper * np.minimum((tt[-1] - tt) / .05, 1), .1, 1.0, 0)
    # allumage : claquement électrique, puis bourdon grave (dents de scie à 90 Hz, deux voix) qui vibre
    allume, eteint = .82, 2.05
    m = int(.12 * SR); tt = t_(m)
    place(out, filtre(rng.standard_normal(m), "highpass", 1200) * np.exp(-tt / .02) * .9, allume, 1.0, 0)
    n = int((eteint - allume + .25) * SR); tt = t_(n)
    env = np.interp(tt, [0, .2, eteint - allume, eteint - allume + .2, tt[-1]], [0, 1, 1, 0, 0])
    f = 90 * (1 + .04 * np.interp(tt, [0, .24], [-1, 0]))
    bourdon = (scie(f, tt) + .7 * scie(f * 1.01, tt) + .4 * np.sin(2 * np.pi * 2 * f * tt)) * (1 + .08 * np.sin(2 * np.pi * 7 * tt))
    bourdon = filtre(bourdon, "lowpass", 1400)
    # le passage de la lame sur le logo : vrombissement qui balaie (effet Doppler)
    swing = 1 + .5 * np.exp(-((tt - .18) / .07) ** 2)
    place(out, np.stack([bourdon * env * swing * .5, bourdon * env * swing * .45], axis=1), allume, .6)
    m = int(.35 * SR); t2 = t_(m)
    place(out, filtre(rng.standard_normal(m), "bandpass", [400, 3000]) * np.sin(np.pi * t2 / .35) ** 2 * .3, eteint - .05, 1.0, 0)   # extinction
    return fondu_final(reverb(out, 1.6, .25, 7000))

def futur():
    """Retour vers le futur : un moteur qui accélère, l'électricité qui crépite, le coup de tonnerre, le feu qui ronfle"""
    out = silence()
    m = int(1.0 * SR); tt = t_(m)
    f = 60 + 260 * (tt / tt[-1]) ** 1.6
    moteur = filtre(scie(f, tt) + .5 * scie(f * 2.01, tt), "lowpass", 1800) * np.minimum(tt / .1, 1) * .3
    place(out, moteur, .02, 1.0, 0)
    for _ in range(60):   # crépitements électriques qui s'intensifient
        q = .3 + rng.random() ** .5 * .7
        mm = int(.015 * SR); t2 = t_(mm)
        place(out, filtre(rng.standard_normal(mm), "highpass", 3000) * np.exp(-t2 / .003), q, rng.uniform(.05, .3), rng.uniform(-.6, .6))
    # la foudre : claquement sec puis roulement de tonnerre
    frappe = 1.0
    m = int(1.8 * SR); tt = t_(m)
    claque = filtre(rng.standard_normal(m), "highpass", 800) * np.exp(-tt / .02)
    roule = filtre(rng.standard_normal(m), "lowpass", 300) * np.exp(-tt / .6) * (1 + .5 * np.sin(2 * np.pi * 3 * tt))
    place(out, np.tanh(2 * (claque * 1.2 + roule * 1.5)) * .9, frappe + .1, 1.0, 0)
    # les traînées de feu qui ronflent
    m = int(1.3 * SR); tt = t_(m)
    place(out, filtre(rng.standard_normal(m), "bandpass", [150, 1500]) * np.interp(tt, [0, .1, 1.3], [0, 1, 0]) * .4, 1.2, 1.0, 0)
    return fondu_final(reverb(out, 2.0, .25, 7000))

def halloween():
    """Halloween : vent lugubre, orgue en mineur, la faux siffle, les chauves-souris s'envolent, un rire de theremin"""
    out = silence()
    n = len(out); tt = t_(n)
    place(out, filtre(rng.standard_normal(n), "bandpass", [200, 900]) * (.05 + .04 * np.sin(2 * np.pi * .7 * tt)), 0, 1.0, 0)
    # orgue : ré mineur grave, qui enfle
    orgue = sum(sum(np.sin(2 * np.pi * f * h * tt) / h for h in (1, 2, 3, 4)) for f in (73.42, 110, 146.83, 174.61))
    place(out, orgue * np.interp(tt, [0, .4, 2.6, 3], [0, .06, .05, 0]), 0, 1.0, 0)
    # la faux fend l'air (0,6 → 1,0 s)
    m = int(.5 * SR); t2 = t_(m)
    place(out, filtre(rng.standard_normal(m), "bandpass", [1500, 7000]) * np.sin(np.pi * t2 / .5) ** 4 * .6, .55, 1.0, 0)
    m = int(.3 * SR); t2 = t_(m)
    place(out, (np.sin(2 * np.pi * 2300 * t2) + .5 * np.sin(2 * np.pi * 3700 * t2)) * np.exp(-t2 / .08) * .2, .94, 1.0, 0)
    # chauves-souris : battements d'ailes rapides et petits cris aigus
    for _ in range(40):
        q = .95 + rng.random() * 1.2
        m = int(.03 * SR); t2 = t_(m)
        place(out, filtre(rng.standard_normal(m), "bandpass", [300, 2000]) * np.exp(-t2 / .008), q, rng.uniform(.1, .3), rng.uniform(-.9, .9))
    for q in (1.05, 1.3, 1.6):
        m = int(.06 * SR); t2 = t_(m)
        place(out, np.sin(2 * np.pi * np.cumsum(7000 - 3000 * t2 / t2[-1]) / SR) * np.sin(np.pi * t2 / .06) * .07, q, 1.0, rng.uniform(-.7, .7))
    # theremin qui ondule et glisse vers le bas
    m = int(1.4 * SR); t2 = t_(m)
    f = 900 * 2 ** (-t2 / 1.4) * (1 + .03 * np.sin(2 * np.pi * 6 * t2))
    place(out, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.interp(t2, [0, .15, 1.2, 1.4], [0, 1, .8, 0]) * .14, 1.3, 1.0, .2)
    return fondu_final(reverb(out, 2.4, .35, 6000))

def ecrire(nom, x):
    x = x / max(1e-9, np.abs(x).max()) * 0.89          # crête à -1 dB
    os.makedirs(SORTIE, exist_ok=True)
    tmp = os.path.join(tempfile.gettempdir(), nom + ".wav")
    with wave.open(tmp, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    dest = os.path.join(SORTIE, f"ouverture-{nom}.mp3")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-c:a", "libmp3lame", "-b:a", "112k", dest], check=True)
    print(dest, os.path.getsize(dest), "octets")

if __name__ == "__main__":
    voulus = sys.argv[1:] or ["thriller", "sf", "western", "fantasy", "noel", "nouvelan", "lumiere",
                              "rois", "marmotte", "chandeleur", "valentin", "etoiles", "futur", "halloween"]
    for nom in voulus:
        x = globals()[nom](banque()) if nom in ("thriller", "lumiere") else globals()[nom]()
        ecrire(nom, x)
