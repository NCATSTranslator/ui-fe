//  Focus: Drug label IDs and links. Kept free of other evidence utilities so Core can import it.

import { DrugLabelRef } from "@/features/Evidence/types/evidence";
import { ResultSet } from "@/features/ResultList/types/results.d";

/**
 * The distinct drug label IDs among an edge's drug labels. An edge lists a label once per source
 * that reported it, so the same ID can appear more than once.
 *
 * @param {DrugLabelRef[]} labels - An edge's drug labels.
 * @returns {string[]} - Each drug label ID once, in the order first seen.
 */
export const getDistinctDrugLabelIds = (labels: DrugLabelRef[]): string[] =>
  [...new Set(labels.map(label => label.id))];

// DailyMed identifies a label by its set id, a UUID
const SET_ID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * The link for a drug label. It comes from the result set's drug labels. A label the result set
 * has no entry for, as for an edge on a canvas, gets the DailyMed link for the set id in its ID.
 *
 * @param {ResultSet | null} resultSet - The dataset containing drug label information.
 * @param {string} id - The drug label ID, e.g. "dailymed:<set id>".
 * @returns {string | null} - The link, or null when there is no entry and the ID holds no set id.
 */
export const getDrugLabelUrl = (resultSet: ResultSet | null, id: string): string | null => {
  const url = resultSet?.data.drug_labels[id]?.url;
  if (url) return url;
  const setId = id.match(SET_ID_PATTERN)?.[0];
  return setId ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${setId.toLowerCase()}` : null;
};
