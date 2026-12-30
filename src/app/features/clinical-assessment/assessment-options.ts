/*
 * AMRIT – Accessible Medical Records via Integrated Technology
 * Integrated EHR (Electronic Health Records) Solution
 *
 * Copyright (C) "Piramal Swasthya Management and Research Institute"
 *
 * This file is part of AMRIT.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see https://www.gnu.org/licenses/.
 */
import { ClinicalOutcome } from '../../core/models/case.model';

/** The coded choices of the Clinical Assessment / Referrals form (PRD). Values are backend codes. */
export interface Option {
  value: string;
  label: string;
}

export const CXR_FINDINGS: (Option & { subOptions: Option[] })[] = [
  {
    value: 'LUNG_OPACITIES',
    label: 'Lung Opacities',
    subOptions: [
      { value: 'CONSOLIDATION', label: 'Consolidation / air-space opacity' },
      { value: 'NODULAR_OPACITY', label: 'Nodular opacity' },
      { value: 'MASS_LIKE_OPACITY', label: 'Mass-like opacity' },
      { value: 'RETICULAR_INTERSTITIAL_OPACITY', label: 'Reticular / interstitial opacity' },
      { value: 'DIFFUSE_MICRONODULAR_OPACITY', label: 'Diffuse micronodular opacity' },
      { value: 'FIBROTIC_LINEAR_OPACITY', label: 'Fibrotic / linear opacity' },
    ],
  },
  {
    value: 'CAVITARY_LESIONS',
    label: 'Cavitary lesions',
    subOptions: [
      { value: 'SINGLE_CAVITY', label: 'Single cavity' },
      { value: 'MULTIPLE_CAVITIES', label: 'Multiple cavities' },
      { value: 'THICK_WALLED_CAVITY', label: 'Thick-walled / irregular cavity' },
    ],
  },
  {
    value: 'LUNG_VOLUME_CHANGES',
    label: 'Lung volume changes',
    subOptions: [
      { value: 'ATELECTASIS', label: 'Atelectasis' },
      { value: 'COLLAPSE', label: 'Partial / Complete collapse' },
      { value: 'VOLUME_LOSS', label: 'Volume loss' },
    ],
  },
  {
    value: 'PLEURAL_ABNORMALITIES',
    label: 'Pleural effusion and abnormalities',
    subOptions: [
      { value: 'PLEURAL_EFFUSION', label: 'Pleural effusion' },
      { value: 'PLEURAL_THICKENING', label: 'Pleural thickening' },
      { value: 'PLEURAL_BASED_OPACITY', label: 'Pleural-based opacity' },
      { value: 'LOCULATED_PLEURAL_COLLECTION', label: 'Loculated pleural collection' },
    ],
  },
  {
    value: 'HILAR_MEDIASTINAL',
    label: 'Hilar / mediastinal abnormalities',
    subOptions: [
      { value: 'HILAR_ENLARGEMENT', label: 'Hilar enlargement / asymmetry' },
      { value: 'MEDIASTINAL_WIDENING', label: 'Mediastinal widening' },
      {
        value: 'HILAR_MEDIASTINAL_LYMPH_NODES',
        label: 'Hilar / mediastinal lymph node enlargement (if reported)',
      },
    ],
  },
  {
    value: 'CARDIAC_PERICARDIAL',
    label: 'Cardiac / pericardial region',
    subOptions: [
      { value: 'ENLARGED_CARDIAC_SILHOUETTE', label: 'Enlarged cardiac silhouette' },
      { value: 'GLOBULAR_CARDIAC_SILHOUETTE', label: 'Globular / water-bottle cardiac silhouette' },
      { value: 'OTHER_CARDIAC_CONTOUR', label: 'Other cardiac contour abnormality' },
    ],
  },
  {
    value: 'LUCENCY',
    label: 'Lucency / decreased opacity',
    subOptions: [
      { value: 'PNEUMOTHORAX', label: 'Pneumothorax' },
      { value: 'HYPERINFLATION', label: 'Hyperinflation' },
      { value: 'EMPHYSEMATOUS_CHANGES', label: 'Emphysematous changes' },
      { value: 'BULLAE_CYSTIC_LUCENCIES', label: 'Bullae / cystic lucencies' },
    ],
  },
  {
    value: 'CALCIFICATION',
    label: 'Calcification / fibro-calcific changes',
    subOptions: [],
  },
  {
    value: 'BONY_LESION',
    label: 'Rib or other bony lesion',
    subOptions: [],
  },
  {
    value: 'SUBCUTANEOUS_EMPHYSEMA',
    label: 'Subcutaneous emphysema',
    subOptions: [],
  },
  {
    value: 'PRESUMPTIVE_LUNG_CANCER',
    label: 'Presumptive lung cancer',
    subOptions: [],
  },
  {
    value: 'OTHER_FINDINGS',
    label: 'Other findings',
    subOptions: [],
  },
];

export const ABNORMALITY_LOCATIONS: Option[] = [
  { value: 'RIGHT_UPPER_ZONE', label: 'Right upper lung zone' },
  { value: 'RIGHT_MIDDLE_ZONE', label: 'Right middle lung zone' },
  { value: 'RIGHT_LOWER_ZONE', label: 'Right lower lung zone' },
  { value: 'LEFT_UPPER_ZONE', label: 'Left upper lung zone' },
  { value: 'LEFT_MIDDLE_ZONE', label: 'Left middle lung zone' },
  { value: 'LEFT_LOWER_ZONE', label: 'Left lower lung zone' },
  { value: 'BILATERAL_LUNG', label: 'Bilateral lung involvement' },
  { value: 'DIFFUSE_LUNG', label: 'Diffuse lung involvement' },
  { value: 'RIGHT_PLEURA', label: 'Right pleura' },
  { value: 'LEFT_PLEURA', label: 'Left pleura' },
  { value: 'BILATERAL_PLEURA', label: 'Bilateral pleura' },
  { value: 'RIGHT_HILUM', label: 'Right hila' },
  { value: 'LEFT_HILUM', label: 'Left hila' },
  { value: 'BILATERAL_HILA', label: 'Bilateral hila' },
  { value: 'MEDIASTINUM', label: 'Mediastinum' },
  { value: 'HEART', label: 'Heart' },
  { value: 'PERICARDIAL_REGION', label: 'Pericardial region' },
  { value: 'BONES_RIBS_CHEST_WALL', label: 'Bones / Ribs / chest wall' },
  { value: 'OTHER_SITES', label: 'Other sites' },
];

export const SUB_CONDITIONS: Partial<Record<ClinicalOutcome, Option[]>> = {
  eptb: [
    { value: 'EPTB_LYMPH_NODE', label: 'Lymph node' },
    { value: 'EPTB_PLEURAL', label: 'Pleural' },
    { value: 'EPTB_ABDOMINAL', label: 'Abdominal' },
    { value: 'EPTB_BONE_JOINT', label: 'Bone and Joint' },
    { value: 'EPTB_CNS', label: 'CNS' },
    { value: 'EPTB_GENITOURINARY', label: 'Genitourinary' },
    { value: 'EPTB_OTHER', label: 'Other' },
  ],
  'other-respiratory': [
    { value: 'RESP_PNEUMONIA', label: 'Pneumonia' },
    { value: 'RESP_COPD_EMPHYSEMA', label: 'COPD or Emphysema' },
    { value: 'RESP_ASTHMA', label: 'Asthma' },
    { value: 'RESP_PLEURAL_DISEASE', label: 'Pleural disease' },
    { value: 'RESP_SUSPECTED_MALIGNANCY', label: 'Suspected malignancy' },
    { value: 'RESP_OTHER', label: 'Other' },
  ],
};

export const CLINICAL_OUTCOMES: ClinicalOutcome[] = [
  'no-abnormality',
  'pulmonary-tb',
  'eptb',
  'pulmonary-and-eptb',
  'other-respiratory',
  'other-non-respiratory',
  'further-evaluation',
];
