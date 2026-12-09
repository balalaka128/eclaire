import { frenchRegistryDate } from '../../i18n/registry-date'
import { frenchCountry, frenchFacility } from '../../i18n/registry-fr'
import { useId, useState } from 'react'
import type { StudyDetail } from '../../api/client'
import { text as englishText } from './en'
import { frenchText } from './fr'
import './StudyLocations.css'

export interface StudyLocationsProps {
  /** Pass the result of getStudy(registryId, selectedCountry). No extra request is made. */
  detail: StudyDetail
  locale?: 'en' | 'fr'
  embedded?: boolean
}

function statusLabel(status: string | null, text: typeof englishText) {
  return status ? text.statuses[status] ?? status : text.unknownStatus
}

function phoneHref(phone: string, extension: string | null) {
  const number = phone.trim().replace(/[\s().-]/g, '')
  if (!/^\+?\d+$/.test(number)) return undefined
  return `tel:${number}${extension && /^\d+$/.test(extension) ? `;ext=${extension}` : ''}`
}

/** Country context comes from the response, so contacts cannot be labelled as a different country. */
export default function StudyLocations({ detail, locale = 'en', embedded = false }: StudyLocationsProps) {
  const countryName = (value: string | null | undefined) => locale === 'fr' ? frenchCountry(value) : value
  const facilityName = (value: string | null | undefined) => locale === 'fr' ? frenchFacility(value) : value
  const text = locale === 'fr' ? frenchText : englishText
  const headingId = useId()
  const hiddenListId = useId()
  const [expanded, setExpanded] = useState(false)
  const { study, next_step: nextStep } = detail
  const country = study.country_recruitment?.country
  const locations = country ? study.locations.filter(
    (site) => site.country?.trim().toLowerCase() === country.trim().toLowerCase(),
  ) : study.locations
  const frenchSites = locations.filter((site) => site.country?.trim().toLowerCase() === 'france')
  const initialSites = country ? locations : frenchSites.length ? frenchSites : locations.slice(0, 5)
  const hiddenSites = country ? [] : frenchSites.length
    ? locations.filter((site) => site.country?.trim().toLowerCase() !== 'france')
    : locations.slice(5)
  const visibleSites = expanded ? [...initialSites, ...hiddenSites] : initialSites
  const originalContacts: NonNullable<StudyDetail['next_step']>['contacts'] = [
    ...visibleSites.flatMap((site) => site.contacts.filter((contact) => contact.name || contact.phone || contact.email || contact.role).map((contact) => ({
      ...contact, source: 'site' as const, facility: [facilityName(site.facility), countryName(site.country)].filter(Boolean).join(' · ') || null,
      city: site.city, site_status: site.status, affiliation: null,
    }))),
    ...(study.central_contacts ?? []).map((contact) => ({ ...contact, source: 'central' as const, facility: null, city: null, site_status: null, affiliation: null })),
    ...(study.overall_officials ?? []).map((contact) => ({ ...contact, source: 'official' as const, phone: null, phone_ext: null, email: null, facility: null, city: null, site_status: null })),
  ]
  const contacts = country ? nextStep?.contacts ?? [] : originalContacts
  const asOf = study.as_of
  const colon = locale === 'fr' ? '\u00a0: ' : ': '
  const renderSite = (site: StudyDetail['study']['locations'][number], index: number) => (
    <li key={index} className="study-locations__card">
      <h4>{facilityName(site.facility) || text.unnamedSite}</h4>
      <p>{site.city || text.unknownCity} · {countryName(site.country)}</p>
      <p className="study-locations__status">
        {text.status}{colon}<strong>{statusLabel(site.status, text)}</strong>
      </p>
    </li>
  )

  return (
    <section className={`study-locations${embedded ? ' study-locations--embedded' : ''}`} aria-labelledby={headingId}>
      <h2 id={headingId}>{text.heading}</h2>
      <>
          <h3>{country ? text.country(countryName(country) ?? country) : text.allCountries}</h3>
          {!country && <p>{frenchSites.length ? text.franceFirst : text.noFrenchSites}</p>}
          {locations.length ? (
            <ul className="study-locations__list">
              {initialSites.map(renderSite)}
            </ul>
          ) : <p>{country ? text.noSites : text.noSitesAll}</p>}
          {hiddenSites.length > 0 && <>
            <button type="button" className="link-button" aria-expanded={expanded} aria-controls={hiddenListId}
              onClick={(event) => {
                setExpanded(!expanded)
                if (expanded) event.currentTarget.focus({ preventScroll: true })
              }}>
              {expanded ? text.hideOtherSites : frenchSites.length ? text.otherCountries(hiddenSites.length) : text.otherSites(hiddenSites.length)}
            </button>
            <ul id={hiddenListId} className="study-locations__list" hidden={!expanded}>
              {hiddenSites.map(renderSite)}
            </ul>
          </>}

          <h3>{text.contacts}</h3>
          {country && !nextStep ? <p>{text.contactsUnavailable}</p> : contacts.length ? (
            <>
              {!contacts.some((contact) => contact.source === 'site') && <p>{text.noSiteContacts}</p>}
              <ul className="study-locations__list">
                {contacts.map((contact, index) => (
                  <li key={index} className="study-locations__card">
                    <p className="study-locations__contact-source">{text.sources[contact.source]}</p>
                    <h4>{contact.name || text.unnamedContact}</h4>
                    {contact.role && <p>{contact.role}</p>}
                    {contact.affiliation && <p>{contact.affiliation}</p>}
                    {contact.source === 'site' && (
                      <>
                        <p>{[facilityName(contact.facility), contact.city].filter(Boolean).join(' · ') || text.unnamedSite}</p>
                        <p>{text.status}{colon}{statusLabel(contact.site_status, text)}</p>
                      </>
                    )}
                    {contact.phone && (
                      <p>{text.phone}{colon}<a href={phoneHref(contact.phone, contact.phone_ext)}>{contact.phone}</a>
                        {contact.phone_ext && <> ({text.extension}{colon}{contact.phone_ext})</>}
                      </p>
                    )}
                    {contact.email && (
                      <p>{text.email}{colon}<a href={`mailto:${encodeURIComponent(contact.email)}`}>{contact.email}</a></p>
                    )}
                    {!contact.phone && !contact.email && <p>{text.noDirectContact}</p>}
                  </li>
                ))}
              </ul>
            </>
          ) : <p>{text.noContacts}</p>}
        </>


      <aside className="study-locations__notice">
        <p>{text.safety}</p>
        {country && nextStep && (
          <ul>{nextStep.not_checked.map((code) => <li key={code}>{text.limits[code]}</li>)}</ul>
        )}
      </aside>
      <p className="study-locations__fetched">
        {text.fetched}{colon}{asOf ? <time dateTime={asOf}>{locale === 'fr' ? frenchRegistryDate(asOf) : asOf.replace('T', ' ').replace(/Z$/, ' UTC')}</time> : text.unknownDate}
      </p>
      {study.registry_url && /^https?:\/\//i.test(study.registry_url) && (
        <a className="study-locations__source" href={study.registry_url} target="_blank" rel="noopener noreferrer">
          {text.source}{study.nct_id ? ` (${study.nct_id})` : ''}
        </a>
      )}
    </section>
  )
}
