# Eclaire

Eclaire helps patients and their relatives find clinical studies and understand them in plain French.

**Live: [eclaire-etudes.vercel.app](https://eclaire-etudes.vercel.app)** · Room mode: [big screen](https://eclaire-etudes.vercel.app/salle) and [phone](https://eclaire-etudes.vercel.app/vote)

![Eclaire home page](docs/screenshots/home.png)

## What it does

Eclaire guides the person through four steps, shown at the top of every page.

1. **Répondre.** The person describes their situation in their own words, such as "migraine". Two shortcuts help people without a precise diagnosis yet and people searching for a relative.
2. **Résultats.** Each matching study appears as a card: what it tests, the condition, whether it is recruiting or finished, and where it takes place. When nothing matches the exact words, studies close in meaning appear, so "mal de tête" finds a migraine study.
3. **Comprendre.** The study page answers simple questions in separate blocks, from the results to what to ask a doctor. "Écouter" reads the page aloud, and "Garder cette étude" keeps the study for the next step.
4. **Préparer.** A checklist, the kept studies, questions for the doctor, a first message to the study centre ready to copy, registry contacts and a printable sheet for the doctor.

A simple glossary and a page on what a clinical study is are always one click away. No name or contact details are needed. Answers stay on the device and are erased when the page is closed. Eclaire explains. It does not give medical advice or decide who can take part.

![A study page](docs/screenshots/study.png)

## The studies

Eclaire uses 20 real clinical studies from ClinicalTrials.gov. They cover epilepsy, migraine, diabetes, heart failure, several cancers and other conditions. Most are finished, so the site explains what they showed. The plain-language texts for these 20 studies come from Nadia, the challenge owner and medical expert of the team.

Room mode ends with a list of type 2 diabetes studies. Their pages show the registry information without a plain-language text.

## Room mode

Room mode is made for a live presentation. The audience joins by scanning a QR code on the big screen, and a host moves through the steps from a separate remote page. Michel, a small character, needs a study, and the audience helps him find one that fits. The final vote and the number of connected phones appear live on the big screen.

| Big screen | Phone |
| --- | --- |
| ![Room mode, big screen](docs/screenshots/room-screen.png) | ![Room mode, phone](docs/screenshots/room-phone.png) |

## Hackathon

Eclaire was built at the Adopt AI for Health hackathon in Paris, 13 to 15 November 2026, and was one of the laureates. One jury member, Sophie Bauer, wrote one word about it: "Brillant".

## This copy

This repository runs on a fixed snapshot of the study data from November 2026. Search runs in the browser. The chat assistant of the full service is not included.

## Run it

The patient site lives in `web/` (React, Vite, TypeScript). Room mode lives in `napr-c/` (Vite, TypeScript).

```bash
cd web
npm ci
npm run dev     # patient site

cd ../napr-c
npm ci
npm run dev     # room mode: /salle, /vote, /animateur
npm test        # tests
npm run build   # whole site, patient pages and room mode, in napr-c/dist/
```

Room mode votes run on a Vercel function with Redis.
