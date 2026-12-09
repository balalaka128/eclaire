const conditions: Record<string, string> = {
  Schizophrenia: 'Schizophrénie', Appendicitis: 'Appendicite', Cholecystitis: 'Cholécystite', Diverticulitis: 'Diverticulite',
  'Intra-Abdominal Abscess': 'Abcès abdominal', 'Intra-Abdominal Infection': 'Infection abdominale', Peritonitis: 'Péritonite',
  'Heart Failure': 'Insuffisance cardiaque', 'Diabetes Mellitus, Type 2': 'Diabète de type 2', Neoplasms: 'Cancer',
  'Prostatic Neoplasms': 'Cancer de la prostate', 'Peripheral T-cell Lymphoma': 'Lymphome T périphérique',
  "Alzheimer's Disease": 'Maladie d’Alzheimer', 'Refractory Partial Seizures': 'Épilepsie partielle résistante',
  'Ovarian Cancer': 'Cancer de l’ovaire', 'Partial Epilepsies': 'Épilepsie partielle', Migraine: 'Migraine',
  'Hematopoietic Stem Cells': 'Greffe de cellules souches', 'Paroxysmal Atrial Fibrillation': 'Fibrillation atriale paroxystique',
  'Small Cell Lung Cancer and Breast Cancer': 'Cancer du poumon à petites cellules et cancer du sein', Wound: 'Plaie',
  'CNS Lesion': 'Lésion du cerveau ou de la moelle épinière', 'Blood Brain Barrier Defect': 'Atteinte de la barrière hémato-encéphalique',
  'Type 1 Diabetes': 'Diabète de type 1', 'Gastrointestinal Cancer, Metastatic': 'Cancer digestif métastatique',
  'Metastatic Colorectal Cancer': 'Cancer colorectal métastatique', 'Spinal Muscular Atrophy': 'Amyotrophie spinale',
}

const countries: Record<string, string> = {
  Argentina: 'Argentine', Australia: 'Australie', Austria: 'Autriche', Belgium: 'Belgique', Brazil: 'Brésil', Bulgaria: 'Bulgarie',
  Canada: 'Canada', Chile: 'Chili', China: 'Chine', Czechia: 'Tchéquie', Denmark: 'Danemark', Estonia: 'Estonie', Finland: 'Finlande',
  France: 'France', Germany: 'Allemagne', Greece: 'Grèce', 'Hong Kong': 'Hong Kong', Hungary: 'Hongrie', India: 'Inde', Ireland: 'Irlande',
  Israel: 'Israël', Italy: 'Italie', Japan: 'Japon', Mexico: 'Mexique', Netherlands: 'Pays-Bas', Norway: 'Norvège', Philippines: 'Philippines',
  Poland: 'Pologne', Portugal: 'Portugal', 'Puerto Rico': 'Porto Rico', Romania: 'Roumanie', Russia: 'Russie',
  'Saudi Arabia': 'Arabie saoudite', Singapore: 'Singapour', Slovakia: 'Slovaquie', Slovenia: 'Slovénie', 'South Africa': 'Afrique du Sud',
  'South Korea': 'Corée du Sud', Spain: 'Espagne', Sweden: 'Suède', Switzerland: 'Suisse', Taiwan: 'Taïwan', 'Turkey (Türkiye)': 'Turquie',
  Ukraine: 'Ukraine', 'United Arab Emirates': 'Émirats arabes unis', 'United Kingdom': 'Royaume-Uni', 'United States': 'États-Unis', Venezuela: 'Venezuela',
}

export function frenchConditions(values: string[]): string[] {
  return [...new Set(values.map(value => conditions[value] ?? value).filter(value => value.trim()))]
}

export function frenchCountry(value: string | null | undefined): string {
  return value ? countries[value] ?? value : ''
}

export function frenchFacility(value: string | null | undefined): string {
  return value ? /\b(research|investigational|study|clinical) site\b/i.test(value) ? 'Centre de recherche' : value : ''
}

export function cleanInterventions<T extends { name: string | null }>(items: T[]): T[] {
  const seen = new Set<string>()
  return items.map(item => {
    let name = item.name?.trim() ?? ''
    name = name.replace(/^[a-z0-9]+\s*\(([^)]+)\)$/i, '$1').trim()
    if (/^(matching placebo|placebo)$/i.test(name)) name = 'placebo'
    if (/^AZD2281$/i.test(name)) name = 'olaparib'
    return { ...item, name: name || null }
  }).filter(item => {
    if (!item.name) return true
    const key = item.name.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function frenchAge(value: string | null, maximum = false): string | null {
  if (!value) return value
  const match = value.match(/^(\d+(?:\.\d+)?)\s+(Years?|Months?|Weeks?|Days?)$/i)
  if (!match) return value
  const count = Number(match[1])
  const unit = match[2].toLowerCase().replace(/s$/, '')
  if (maximum && unit === 'year' && count >= 100) return 'pas de limite'
  const units: Record<string, string> = { year: count === 1 ? 'an' : 'ans', month: 'mois', week: count === 1 ? 'semaine' : 'semaines', day: count === 1 ? 'jour' : 'jours' }
  return `${match[1]} ${units[unit]}`
}

export function frenchSex(value: string | null): string | null {
  return value ? ({ FEMALE: 'Femmes', MALE: 'Hommes', ALL: 'Femmes et hommes' } as Record<string, string>)[value] ?? value : value
}
