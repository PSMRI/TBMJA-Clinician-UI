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
/// <reference lib="webworker" />
/**
 * DICOM frame decoder worker.
 *
 * @cornerstonejs/dicom-image-loader creates this worker itself with
 * `new Worker(new URL(..., import.meta.url))` *inside node_modules*, which
 * Angular's esbuild builder does not bundle (404 in dev, missing in prod).
 * So the app owns the worker entry and the loader is pointed at it
 * (see CornerstoneEngine.init). The relative path is deliberate: the package
 * `exports` map doesn't expose this file.
 */
import '../../../../../node_modules/@cornerstonejs/dicom-image-loader/dist/esm/decodeImageFrameWorker.js';
