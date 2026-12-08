# Eclaire

Clinical studies explained to patients and their relatives in plain French.

**Live: [eclaire-etudes.vercel.app](https://eclaire-etudes.vercel.app)** · Room mode: [big screen](https://eclaire-etudes.vercel.app/salle) and [phone](https://eclaire-etudes.vercel.app/vote)

![Eclaire home page](docs/screenshots/home.png)

## What it does

A person writes what they are dealing with, such as "migraine", and Eclaire finds matching clinical studies. Each study page answers simple questions in plain French: why was the study done, who was it for, what did taking part look like, and what were the results? The full results from the registry open on request, and the page ends with questions to ask a doctor. Eclaire explains. It does not give medical advice. No name or contact details are needed, and answers stay on the person's device and are erased when the page is closed.

## The studies

This version of Eclaire works with 20 real clinical studies from ClinicalTrials.gov. They cover epilepsy, migraine, diabetes, heart failure, several cancers and other conditions. Most of them are finished, so the site explains what they showed. The plain-language texts come from Nadia, the challenge owner and medical expert of the team.

![A study page](docs/screenshots/study.png)

## Room mode

Room mode is made for a live presentation. The audience joins by scanning a QR code on the big screen, and a host moves through the steps from a separate remote page. Michel, a small character, needs a study, and the audience helps him find one that fits. The final vote and the number of connected phones appear live on the big screen.

| Big screen | Phone |
| --- | --- |
| ![Room mode, big screen](docs/screenshots/room-screen.png) | ![Room mode, phone](docs/screenshots/room-phone.png) |

## Hackathon

Eclaire was built at the Adopt AI for Health hackathon in Paris, 13 to 15 November 2026, and was one of the laureates. One jury member, Sophie Bauer, wrote one word about it: "Brillant".

## Team

- Nadia: challenge owner, medical texts, patient language
- Ivan: backend and the team website [eclaire.eu](https://eclaire.eu)
- LIN Hezi and Yan Zhao: frontend
- Dmitrii: demo scenario, data and registries, plain-language rules, look of the site, pitch

## My part

I built this version of Eclaire, with the room mode. In the team, I worked on the demo scenario, the data and the clinical registries, the rules for the plain-language level, the look of the site, and the pitch. The team later moved this look to the team website eclaire.eu.

## Run it

The site lives in `napr-c/`.

```bash
cd napr-c
npm ci
npm run dev     # local site
npm test        # tests
npm run build   # production build in dist/
```

Built with Vite and TypeScript. Room mode votes run on a Vercel function with Redis.
