// Links to the outside sources that evidence is cited from. Every place that turns a publication
// or trial id into a link builds it here, so the same id always leads to the same page.

const PUBMED_URL = 'https://pubmed.ncbi.nlm.nih.gov';
const PMC_URL = 'https://pmc.ncbi.nlm.nih.gov/articles';
const CLINICAL_TRIALS_URL = 'https://clinicaltrials.gov/study';

/**
 * The PubMed page for an article.
 *
 * @param {string} pmid - The PubMed id, bare or prefixed, e.g. "1442369" or "PMID:1442369".
 * @returns {string} The link to the article.
 */
export const getPubmedUrl = (pmid: string): string =>
  `${PUBMED_URL}/${pmid.trim().replace(/^PMID:?\s*/i, '')}/`;

/**
 * The PubMed Central page for an article.
 *
 * @param {string} pmcid - The PMC id, bare or prefixed, e.g. "7654321", "PMC7654321" or "PMC:PMC7654321".
 * @returns {string} The link to the article.
 */
export const getPmcUrl = (pmcid: string): string =>
  `${PMC_URL}/PMC${pmcid.trim().replace(/^(?:PMC:?\s*)+/i, '')}/`;

/**
 * The ClinicalTrials.gov page for a study.
 *
 * @param {string} trialId - The study's NCT number, alone or within a longer id, e.g. "NCT01234567"
 * or "clinicaltrials:NCT01234567".
 * @returns {string} The link to the study.
 */
export const getClinicalTrialUrl = (trialId: string): string => {
  const nctNumber = trialId.match(/NCT\d+/i)?.[0].toUpperCase();
  return `${CLINICAL_TRIALS_URL}/${nctNumber ?? trialId.trim().replace(/^clinicaltrials:?\s*/i, '')}`;
};
