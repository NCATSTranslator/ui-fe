import { FC, ReactNode } from "react";
import styles from './ResultItemName.module.scss';
import { Result, ResultNode } from "@/features/ResultList/types/results.d";
import { formatBiolinkNode, getFormattedPathfinderName } from "@/features/Core/utils/stringFormatters";
import { getNodeIcon } from "@/features/Core/utils/entityLinks";
import Highlighter from "react-highlight-words";
import ArrowIcon from "@/assets/icons/directional/Arrows/Arrow Right.svg?react";
import { useColorModeEnabled } from "@/features/Core/hooks/useNodeColors";
import { getNodeColorStyle } from "@/features/Core/utils/nodeColors";
import { joinClasses } from "@/features/Core/utils/classHelpers";

type ResultItemNameProps = {
  isPathfinder?: boolean;
  subjectNode?: ResultNode;
  objectNode?: ResultNode;
  item: Result;
  activeEntityFilters: string[];
  nameString: string;
}

const ResultItemName: FC<ResultItemNameProps> = ( {isPathfinder = false, subjectNode, objectNode, item, activeEntityFilters, nameString }) => {
  const colorModeEnabled = useColorModeEnabled();

  if(!subjectNode || !objectNode) {
    console.warn("Cannot generate result item name, subject or object node prop is missing."); 
    return null;
  }

  const icon: ReactNode = getNodeIcon(subjectNode.types[0]);
  const pathfinderNameArray = (isPathfinder) ? item.drug_name.split("/") : null;

  // The chip only takes up space while color mode is on; otherwise its children lay out as before
  const chipClass = joinClasses(styles.chip, colorModeEnabled && styles.colored);
  const getChipStyle = (type: string | undefined) => colorModeEnabled ? getNodeColorStyle(type) : undefined;

  return (
    <>
      {
        isPathfinder
        ?
          <>
            {
              pathfinderNameArray?.map( (name, i) => {
                const isLastItem = (i === pathfinderNameArray.length - 1);
                // The first and last segments are the result's subject and object; the rest name a node type
                let endNode: ResultNode | null = null;
                if(i === 0) endNode = subjectNode;
                else if(isLastItem) endNode = objectNode;
                const pfNameString = endNode
                  ? formatBiolinkNode(name, endNode.types[0], null)
                  : getFormattedPathfinderName(name);
                const pfNodeType = endNode
                  ? endNode.types[0]
                  : `biolink:${pfNameString.replaceAll(" ", "_")}`;
                return (
                  <span key={i} className={styles.nameContainer} title={pfNameString}>
                    <span className={chipClass} style={getChipStyle(pfNodeType)}>
                      {getNodeIcon(pfNodeType)}
                      <Highlighter
                        highlightClassName="highlight"
                        searchWords={activeEntityFilters}
                        autoEscape={true}
                        textToHighlight={pfNameString}
                        className={`${styles.name}`}
                      />
                    </span>
                    {
                      !isLastItem &&
                      <ArrowIcon className={styles.arrow}/>
                    }
                  </span>
                )
              })
            }
          </>
        :
          <span className={chipClass} style={getChipStyle(subjectNode.types[0])}>
            <span className={styles.icon}>{icon}</span>
            <span className={styles.name} title={nameString}>
              <Highlighter
                highlightClassName="highlight"
                searchWords={activeEntityFilters}
                autoEscape={true}
                textToHighlight={nameString}
              />
            </span>
          </span>
      }
    </>
  )
}

export default ResultItemName;