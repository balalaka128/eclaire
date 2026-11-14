const modules = {
  identificationModule: 'identification', descriptionModule: 'detailedDescription',
  eligibilityModule: 'eligibility', designModule: 'design', armsInterventionsModule: 'interventions',
  contactsLocationsModule: 'locations', statusModule: 'status', conditionsModule: 'conditions',
  outcomesModule: 'outcomes', sponsorCollaboratorsModule: 'sponsors', oversightModule: 'oversight',
  referencesModule: 'references',
};

export function sourceLabel(path, labels) {
  const parts = String(path || '').split('.');
  const module = parts[0] === 'protocolSection' ? parts[1] : parts[0];
  const field = parts.at(-1);
  if (module === 'identificationModule' && field === 'officialTitle') return labels.officialTitle;
  if (module === 'identificationModule' && field === 'briefTitle') return labels.briefTitle;
  if (module === 'descriptionModule' && field === 'briefSummary') return labels.summary;
  return labels[modules[module]] || labels.registry;
}
