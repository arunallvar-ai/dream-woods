import { calcGstPaise, withGst } from './gst';
import { sumPaise, type Paise } from './money';

export interface AdditionalWorkInput {
  basePaise: Paise;
  gstEnabled: boolean;
  gstRateBps: number;
}

export interface ProjectValuationInput {
  /** The initial quote. Informational only — NEVER part of the project total. */
  proposalPaise: Paise;
  finalisedBasePaise: Paise;
  finalisedGstEnabled: boolean;
  finalisedGstRateBps: number;
  additionalWork: readonly AdditionalWorkInput[];
}

export interface ProjectValuation {
  proposalPaise: Paise;
  finalisedBasePaise: Paise;
  finalisedGstPaise: Paise;
  finalisedTotalPaise: Paise;
  additionalBasePaise: Paise;
  additionalGstPaise: Paise;
  additionalTotalPaise: Paise;
  totalProjectValuePaise: Paise;
}

/**
 * Total Project Value =
 *   Finalised base + GST on finalised base + Σ additional base + Σ additional GST
 * The proposal value is deliberately excluded.
 */
export function computeProjectValuation(input: ProjectValuationInput): ProjectValuation {
  const finalised = withGst(input.finalisedBasePaise, input.finalisedGstRateBps, input.finalisedGstEnabled);
  const addBases = input.additionalWork.map((w) => w.basePaise);
  const addGsts = input.additionalWork.map((w) => calcGstPaise(w.basePaise, w.gstRateBps, w.gstEnabled));
  const additionalBasePaise = sumPaise(addBases);
  const additionalGstPaise = sumPaise(addGsts);
  const additionalTotalPaise = additionalBasePaise + additionalGstPaise;
  return {
    proposalPaise: input.proposalPaise,
    finalisedBasePaise: finalised.basePaise,
    finalisedGstPaise: finalised.gstPaise,
    finalisedTotalPaise: finalised.totalPaise,
    additionalBasePaise,
    additionalGstPaise,
    additionalTotalPaise,
    totalProjectValuePaise: finalised.totalPaise + additionalTotalPaise,
  };
}
