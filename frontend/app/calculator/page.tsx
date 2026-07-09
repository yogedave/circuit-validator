"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";

// Conduit database by Mode and Type (scraped from Southwire)
const CONDUIT_DATA: Record<string, Record<string, Record<string, { insideDiameter: number }>>> = {
  "NEC": {
    "EMT": {
      "1/2\"": { insideDiameter: 0.622 },
      "3/4\"": { insideDiameter: 0.824 },
      "1\"": { insideDiameter: 1.049 },
      "1-1/4\"": { insideDiameter: 1.38 },
      "1-1/2\"": { insideDiameter: 1.61 },
      "2\"": { insideDiameter: 2.067 },
      "2-1/2\"": { insideDiameter: 2.731 },
      "3\"": { insideDiameter: 3.356 },
      "3-1/2\"": { insideDiameter: 3.834 },
      "4\"": { insideDiameter: 4.334 },
    },
    "PVC Sch 40 & HDPE": {
      "1/2\"": { insideDiameter: 0.602 },
      "3/4\"": { insideDiameter: 0.804 },
      "1\"": { insideDiameter: 1.029 },
      "1-1/4\"": { insideDiameter: 1.36 },
      "1-1/2\"": { insideDiameter: 1.59 },
      "2\"": { insideDiameter: 2.047 },
      "2-1/2\"": { insideDiameter: 2.445 },
      "3\"": { insideDiameter: 3.042 },
      "3-1/2\"": { insideDiameter: 3.521 },
      "4\"": { insideDiameter: 3.998 },
      "5\"": { insideDiameter: 5.016 },
      "6\"": { insideDiameter: 6.031 },
    },
    "PVC Sch 80": {
      "1/2\"": { insideDiameter: 0.526 },
      "3/4\"": { insideDiameter: 0.722 },
      "1\"": { insideDiameter: 0.936 },
      "1-1/4\"": { insideDiameter: 1.255 },
      "1-1/2\"": { insideDiameter: 1.476 },
      "2\"": { insideDiameter: 1.913 },
      "2-1/2\"": { insideDiameter: 2.29 },
      "3\"": { insideDiameter: 2.864 },
      "3-1/2\"": { insideDiameter: 3.326 },
      "4\"": { insideDiameter: 3.786 },
      "5\"": { insideDiameter: 4.768 },
      "6\"": { insideDiameter: 5.709 },
    },
    "Flex FMC": {
      "3/8\"": { insideDiameter: 0.384 },
      "1/2\"": { insideDiameter: 0.635 },
      "3/4\"": { insideDiameter: 0.824 },
      "1\"": { insideDiameter: 1.02 },
      "1-1/4\"": { insideDiameter: 1.275 },
      "1-1/2\"": { insideDiameter: 1.538 },
      "2\"": { insideDiameter: 2.04 },
      "2-1/2\"": { insideDiameter: 2.5 },
      "3\"": { insideDiameter: 3.0 },
      "3-1/2\"": { insideDiameter: 3.5 },
      "4\"": { insideDiameter: 4.0 },
    },
    "RMC (GRC)": {
      "1/2\"": { insideDiameter: 0.632 },
      "3/4\"": { insideDiameter: 0.836 },
      "1\"": { insideDiameter: 1.063 },
      "1-1/4\"": { insideDiameter: 1.394 },
      "1-1/2\"": { insideDiameter: 1.624 },
      "2\"": { insideDiameter: 2.083 },
      "2-1/2\"": { insideDiameter: 2.489 },
      "3\"": { insideDiameter: 3.09 },
      "3-1/2\"": { insideDiameter: 3.57 },
      "4\"": { insideDiameter: 4.05 },
      "5\"": { insideDiameter: 5.073 },
      "6\"": { insideDiameter: 6.093 },
    },
    "Flex LFMC": {
      "3/8\"": { insideDiameter: 0.494 },
      "1/2\"": { insideDiameter: 0.632 },
      "3/4\"": { insideDiameter: 0.83 },
      "1\"": { insideDiameter: 1.054 },
      "1-1/4\"": { insideDiameter: 1.395 },
      "1-1/2\"": { insideDiameter: 1.588 },
      "2\"": { insideDiameter: 2.033 },
      "2-1/2\"": { insideDiameter: 2.493 },
      "3\"": { insideDiameter: 3.085 },
      "3-1/2\"": { insideDiameter: 3.52 },
      "4\"": { insideDiameter: 4.02 },
    },
    "Flex LFNC-B": {
      "3/8\"": { insideDiameter: 0.494 },
      "1/2\"": { insideDiameter: 0.632 },
      "3/4\"": { insideDiameter: 0.83 },
      "1\"": { insideDiameter: 1.054 },
      "1-1/4\"": { insideDiameter: 1.395 },
      "1-1/2\"": { insideDiameter: 1.588 },
      "2\"": { insideDiameter: 2.033 },
    },
    "IMC": {
      "1/2\"": { insideDiameter: 0.66 },
      "3/4\"": { insideDiameter: 0.864 },
      "1\"": { insideDiameter: 1.105 },
      "1-1/4\"": { insideDiameter: 1.448 },
      "1-1/2\"": { insideDiameter: 1.683 },
      "2\"": { insideDiameter: 2.15 },
      "2-1/2\"": { insideDiameter: 2.557 },
      "3\"": { insideDiameter: 3.176 },
      "3-1/2\"": { insideDiameter: 3.671 },
      "4\"": { insideDiameter: 4.166 },
    },
    "SDR 9": {
      "1/2\"": { insideDiameter: 0.633 },
      "3/4\"": { insideDiameter: 0.797 },
      "1\"": { insideDiameter: 1.003 },
      "1-1/4\"": { insideDiameter: 1.27 },
      "1-1/2\"": { insideDiameter: 1.452 },
      "2\"": { insideDiameter: 1.816 },
      "2-1/2\"": { insideDiameter: 2.198 },
      "3\"": { insideDiameter: 2.676 },
      "4\"": { insideDiameter: 3.44 },
      "5\"": { insideDiameter: 4.252 },
      "6\"": { insideDiameter: 5.064 },
    },
    "SDR11": {
      "1/2\"": { insideDiameter: 0.667 },
      "3/4\"": { insideDiameter: 0.84 },
      "1\"": { insideDiameter: 1.055 },
      "1-1/4\"": { insideDiameter: 1.338 },
      "1-1/2\"": { insideDiameter: 1.533 },
      "2\"": { insideDiameter: 1.917 },
      "2-1/2\"": { insideDiameter: 2.322 },
      "3\"": { insideDiameter: 2.826 },
      "4\"": { insideDiameter: 3.633 },
      "5\"": { insideDiameter: 4.49 },
      "6\"": { insideDiameter: 5.348 },
    },
    "SDR 13.5": {
      "1/2\"": { insideDiameter: 0.696 },
      "3/4\"": { insideDiameter: 0.874 },
      "1\"": { insideDiameter: 1.101 },
      "1-1/4\"": { insideDiameter: 1.394 },
      "1-1/2\"": { insideDiameter: 1.598 },
      "2\"": { insideDiameter: 2.002 },
      "2-1/2\"": { insideDiameter: 2.423 },
      "3\"": { insideDiameter: 2.951 },
      "4\"": { insideDiameter: 3.794 },
      "5\"": { insideDiameter: 4.689 },
      "6\"": { insideDiameter: 5.585 },
    },
    "TC-7": {
      "3/4\"": { insideDiameter: 0.91 },
      "1\"": { insideDiameter: 1.145 },
      "1-1/4\"": { insideDiameter: 1.44 },
      "1-1/2\"": { insideDiameter: 1.65 },
      "2\"": { insideDiameter: 2.065 },
      "2-1/2\"": { insideDiameter: 2.449 },
      "3\"": { insideDiameter: 3.048 },
    },
  },
  "UTILITY": {
    "SDR 9": {
      "1/2\"": { insideDiameter: 0.633 },
      "3/4\"": { insideDiameter: 0.797 },
      "1\"": { insideDiameter: 1.003 },
      "1-1/4\"": { insideDiameter: 1.27 },
      "1-1/2\"": { insideDiameter: 1.452 },
      "2\"": { insideDiameter: 1.816 },
      "2-1/2\"": { insideDiameter: 2.198 },
      "3\"": { insideDiameter: 2.676 },
      "4\"": { insideDiameter: 3.44 },
      "5\"": { insideDiameter: 4.252 },
      "6\"": { insideDiameter: 5.064 },
      "8\"": { insideDiameter: 6.593 },
    },
    "SDR 11": {
      "1/2\"": { insideDiameter: 0.667 },
      "3/4\"": { insideDiameter: 0.84 },
      "1\"": { insideDiameter: 1.055 },
      "1-1/4\"": { insideDiameter: 1.338 },
      "1-1/2\"": { insideDiameter: 1.533 },
      "2\"": { insideDiameter: 1.917 },
      "2-1/2\"": { insideDiameter: 2.322 },
      "3\"": { insideDiameter: 2.826 },
      "4\"": { insideDiameter: 3.633 },
      "5\"": { insideDiameter: 4.49 },
      "6\"": { insideDiameter: 5.348 },
      "8\"": { insideDiameter: 6.963 },
    },
    "SDR 13.5": {
      "1/2\"": { insideDiameter: 0.696 },
      "3/4\"": { insideDiameter: 0.874 },
      "1\"": { insideDiameter: 1.101 },
      "1-1/4\"": { insideDiameter: 1.394 },
      "1-1/2\"": { insideDiameter: 1.598 },
      "2\"": { insideDiameter: 2.002 },
      "2-1/2\"": { insideDiameter: 2.423 },
      "3\"": { insideDiameter: 2.951 },
      "4\"": { insideDiameter: 3.794 },
      "5\"": { insideDiameter: 4.689 },
      "6\"": { insideDiameter: 5.585 },
      "8\"": { insideDiameter: 7.271 },
    },
    "TC-7": {
      "3/4\"": { insideDiameter: 0.91 },
      "1\"": { insideDiameter: 1.145 },
      "1-1/4\"": { insideDiameter: 1.44 },
      "1-1/2\"": { insideDiameter: 1.65 },
      "2\"": { insideDiameter: 2.065 },
      "2-1/2\"": { insideDiameter: 2.449 },
      "3\"": { insideDiameter: 3.048 },
    },
    "PVC Sch 40 & HDPE": {
      "1/2\"": { insideDiameter: 0.602 },
      "3/4\"": { insideDiameter: 0.804 },
      "1\"": { insideDiameter: 1.029 },
      "1-1/4\"": { insideDiameter: 1.36 },
      "1-1/2\"": { insideDiameter: 1.59 },
      "2\"": { insideDiameter: 2.047 },
      "2-1/2\"": { insideDiameter: 2.445 },
      "3\"": { insideDiameter: 3.042 },
      "3-1/2\"": { insideDiameter: 3.52 },
      "4\"": { insideDiameter: 3.998 },
      "5\"": { insideDiameter: 5.016 },
      "6\"": { insideDiameter: 6.031 },
      "8\"": { insideDiameter: 7.941 },
    },
    "PVC Sch 80": {
      "1/2\"": { insideDiameter: 0.526 },
      "3/4\"": { insideDiameter: 0.722 },
      "1\"": { insideDiameter: 0.936 },
      "1-1/4\"": { insideDiameter: 1.255 },
      "1-1/2\"": { insideDiameter: 1.476 },
      "2\"": { insideDiameter: 1.913 },
      "2-1/2\"": { insideDiameter: 2.29 },
      "3\"": { insideDiameter: 2.864 },
      "3-1/2\"": { insideDiameter: 3.326 },
      "4\"": { insideDiameter: 3.786 },
      "5\"": { insideDiameter: 4.768 },
      "6\"": { insideDiameter: 5.709 },
      "8\"": { insideDiameter: 7.565 },
    },
  },
};

// Conductor database by Mode and Type (scraped from Southwire)
const WIRE_DATA: Record<string, Record<string, Record<string, { diameter: number; area: number }>>> = {
  "NEC": {
    "Copper THHN": {
      "14 SOL": { diameter: 0.102, area: 0.0082 },
      "12 SOL": { diameter: 0.119, area: 0.0111 },
      "10 SOL": { diameter: 0.15, area: 0.0177 },
      "14 STR": { diameter: 0.109, area: 0.0093 },
      "12 STR": { diameter: 0.128, area: 0.0129 },
      "10 STR": { diameter: 0.161, area: 0.0204 },
      "8 STR": { diameter: 0.213, area: 0.0356 },
      "6 STR": { diameter: 0.249, area: 0.0487 },
      "4 STR": { diameter: 0.318, area: 0.0794 },
      "3 STR": { diameter: 0.346, area: 0.094 },
      "2 STR": { diameter: 0.378, area: 0.1122 },
      "1 STR": { diameter: 0.435, area: 0.1486 },
      "1/0 STR": { diameter: 0.474, area: 0.1765 },
      "2/0 STR": { diameter: 0.518, area: 0.2107 },
      "3/0 STR": { diameter: 0.568, area: 0.2534 },
      "4/0 STR": { diameter: 0.624, area: 0.3058 },
      "250 kcmil": { diameter: 0.694, area: 0.3783 },
      "300 kcmil": { diameter: 0.747, area: 0.4383 },
      "350 kcmil": { diameter: 0.797, area: 0.4989 },
      "400 kcmil": { diameter: 0.842, area: 0.5568 },
      "500 kcmil": { diameter: 0.926, area: 0.6735 },
      "600 kcmil": { diameter: 1.024, area: 0.8235 },
      "750 kcmil": { diameter: 1.126, area: 0.9958 },
      "1000 kcmil": { diameter: 1.275, area: 1.2768 },
    },
    "Copper XHHW": {
      "14 STR": { diameter: 0.13, area: 0.0133 },
      "12 SOL": { diameter: 0.141, area: 0.0156 },
      "10 SOL": { diameter: 0.147, area: 0.017 },
      "12 STR": { diameter: 0.162, area: 0.0206 },
      "10 STR": { diameter: 0.171, area: 0.023 },
      "8 STR": { diameter: 0.232, area: 0.0423 },
      "6 STR": { diameter: 0.268, area: 0.0564 },
      "4 STR": { diameter: 0.311, area: 0.076 },
      "3 STR": { diameter: 0.337, area: 0.0892 },
      "2 STR": { diameter: 0.367, area: 0.1058 },
      "1 STR": { diameter: 0.435, area: 0.1486 },
      "1/0 STR": { diameter: 0.477, area: 0.1787 },
      "2/0 STR": { diameter: 0.521, area: 0.2132 },
      "3/0 STR": { diameter: 0.571, area: 0.2561 },
      "4/0 STR": { diameter: 0.627, area: 0.3088 },
      "250 kcmil": { diameter: 0.695, area: 0.3794 },
      "300 kcmil": { diameter: 0.748, area: 0.4394 },
      "350 kcmil": { diameter: 0.798, area: 0.5001 },
      "400 kcmil": { diameter: 0.843, area: 0.5581 },
      "500 kcmil": { diameter: 0.927, area: 0.6749 },
      "600 kcmil": { diameter: 1.033, area: 0.8381 },
      "700 kcmil": { diameter: 1.102, area: 0.9538 },
      "750 kcmil": { diameter: 1.135, area: 1.0118 },
      "1000 kcmil": { diameter: 1.284, area: 1.2949 },
    },
    "Copper RHH-USE": {
      "14 STR": { diameter: 0.16, area: 0.0201 },
      "12 STR": { diameter: 0.177, area: 0.0246 },
      "10 STR": { diameter: 0.201, area: 0.0317 },
      "8 STR": { diameter: 0.256, area: 0.0515 },
      "6 STR": { diameter: 0.294, area: 0.0679 },
      "4 STR": { diameter: 0.341, area: 0.0913 },
      "2 STR": { diameter: 0.397, area: 0.1238 },
      "1 STR": { diameter: 0.484, area: 0.184 },
      "1/0 STR": { diameter: 0.52, area: 0.2124 },
      "2/0 STR": { diameter: 0.557, area: 0.2437 },
      "3/0 STR": { diameter: 0.614, area: 0.2961 },
      "4/0 STR": { diameter: 0.673, area: 0.3557 },
      "250 kcmil": { diameter: 0.748, area: 0.4394 },
      "300 kcmil": { diameter: 0.804, area: 0.5077 },
      "350 kcmil": { diameter: 0.854, area: 0.5728 },
      "400 kcmil": { diameter: 0.899, area: 0.6348 },
      "500 kcmil": { diameter: 0.983, area: 0.7589 },
      "600 kcmil": { diameter: 1.089, area: 0.9314 },
      "700 kcmil": { diameter: 1.158, area: 1.0532 },
      "750 kcmil": { diameter: 1.191, area: 1.1141 },
      "800 kcmil": { diameter: 1.223, area: 1.1747 },
      "900 kcmil": { diameter: 1.283, area: 1.2928 },
      "1000 kcmil": { diameter: 1.34, area: 1.4103 },
    },
    "Aluminum THHN": {
      "8 STR": { diameter: 0.204, area: 0.0327 },
      "6 STR": { diameter: 0.239, area: 0.0449 },
      "4 STR": { diameter: 0.305, area: 0.0731 },
      "2 STR": { diameter: 0.36, area: 0.1018 },
      "1 STR": { diameter: 0.413, area: 0.134 },
      "1/0 STR": { diameter: 0.45, area: 0.159 },
      "2/0 STR": { diameter: 0.49, area: 0.1886 },
      "3/0 STR": { diameter: 0.537, area: 0.2265 },
      "4/0 STR": { diameter: 0.589, area: 0.2725 },
      "250 kcmil": { diameter: 0.656, area: 0.338 },
      "300 kcmil": { diameter: 0.706, area: 0.3915 },
      "350 kcmil": { diameter: 0.752, area: 0.4441 },
      "400 kcmil": { diameter: 0.795, area: 0.4964 },
      "500 kcmil": { diameter: 0.872, area: 0.5972 },
      "600 kcmil": { diameter: 0.971, area: 0.7405 },
      "700 kcmil": { diameter: 1.035, area: 0.8413 },
      "750 kcmil": { diameter: 1.066, area: 0.8925 },
      "900 kcmil": { diameter: 1.139, area: 1.0189 },
      "1000 kcmil": { diameter: 1.218, area: 1.1652 },
    },
    "Aluminum XHHW": {
      "8 STR": { diameter: 0.227, area: 0.0405 },
      "6 STR": { diameter: 0.259, area: 0.0527 },
      "4 STR": { diameter: 0.303, area: 0.0721 },
      "2 STR": { diameter: 0.358, area: 0.1007 },
      "1 STR": { diameter: 0.413, area: 0.134 },
      "1/0 STR": { diameter: 0.45, area: 0.159 },
      "2/0 STR": { diameter: 0.49, area: 0.1886 },
      "3/0 STR": { diameter: 0.537, area: 0.2265 },
      "4/0 STR": { diameter: 0.589, area: 0.2725 },
      "250 kcmil": { diameter: 0.65, area: 0.3318 },
      "300 kcmil": { diameter: 0.7, area: 0.3848 },
      "350 kcmil": { diameter: 0.746, area: 0.4371 },
      "400 kcmil": { diameter: 0.789, area: 0.4889 },
      "500 kcmil": { diameter: 0.866, area: 0.589 },
      "600 kcmil": { diameter: 0.973, area: 0.7436 },
      "700 kcmil": { diameter: 1.037, area: 0.8446 },
      "750 kcmil": { diameter: 1.068, area: 0.8958 },
      "900 kcmil": { diameter: 1.162, area: 1.0605 },
      "1000 kcmil": { diameter: 1.22, area: 1.169 },
    },
    "Aluminum RHH-USE": {
      "6 STR": { diameter: 0.283, area: 0.0629 },
      "4 STR": { diameter: 0.333, area: 0.0871 },
      "2 STR": { diameter: 0.388, area: 0.1182 },
      "1 STR": { diameter: 0.459, area: 0.1655 },
      "1/0 STR": { diameter: 0.496, area: 0.1932 },
      "2/0 STR": { diameter: 0.536, area: 0.2256 },
      "3/0 STR": { diameter: 0.583, area: 0.2669 },
      "4/0 STR": { diameter: 0.635, area: 0.3167 },
      "250 kcmil": { diameter: 0.71, area: 0.3959 },
      "300 kcmil": { diameter: 0.76, area: 0.4536 },
      "350 kcmil": { diameter: 0.806, area: 0.5102 },
      "400 kcmil": { diameter: 0.849, area: 0.5661 },
      "500 kcmil": { diameter: 0.926, area: 0.6735 },
      "600 kcmil": { diameter: 1.033, area: 0.8381 },
      "700 kcmil": { diameter: 1.1, area: 0.9503 },
      "750 kcmil": { diameter: 1.128, area: 0.9993 },
      "900 kcmil": { diameter: 1.222, area: 1.1728 },
      "1000 kcmil": { diameter: 1.28, area: 1.2868 },
    },
    "Copper 2kV PV Wire": {
      "14 STR": { diameter: 0.224, area: 0.0394 },
      "12 STR": { diameter: 0.243, area: 0.0464 },
      "10 STR": { diameter: 0.263, area: 0.0543 },
      "8 STR": { diameter: 0.313, area: 0.0769 },
      "6 STR": { diameter: 0.349, area: 0.0957 },
      "4 STR": { diameter: 0.396, area: 0.1232 },
      "2 STR": { diameter: 0.456, area: 0.1633 },
      "1 STR": { diameter: 0.532, area: 0.2223 },
      "1/0 STR": { diameter: 0.57, area: 0.2552 },
      "2/0 STR": { diameter: 0.614, area: 0.2961 },
      "3/0 STR": { diameter: 0.664, area: 0.3463 },
      "4/0 STR": { diameter: 0.72, area: 0.4072 },
      "250 kcmil": { diameter: 0.782, area: 0.4803 },
      "300 kcmil": { diameter: 0.851, area: 0.5688 },
      "350 kcmil": { diameter: 0.901, area: 0.6376 },
      "400 kcmil": { diameter: 0.946, area: 0.7029 },
      "500 kcmil": { diameter: 1.006, area: 0.7949 },
      "600 kcmil": { diameter: 1.136, area: 1.0136 },
      "750 kcmil": { diameter: 1.238, area: 1.2037 },
      "1000 kcmil": { diameter: 1.387, area: 1.5109 },
    },
    "Aluminum 2kV PV Wire": {
      "6 STR": { diameter: 0.349, area: 0.0957 },
      "4 STR": { diameter: 0.383, area: 0.1152 },
      "2 STR": { diameter: 0.438, area: 0.1507 },
      "1 STR": { diameter: 0.519, area: 0.2116 },
      "1/0 STR": { diameter: 0.546, area: 0.2341 },
      "2/0 STR": { diameter: 0.586, area: 0.2697 },
      "3/0 STR": { diameter: 0.633, area: 0.3147 },
      "4/0 STR": { diameter: 0.685, area: 0.3685 },
      "250 kcmil": { diameter: 0.76, area: 0.4536 },
      "300 kcmil": { diameter: 0.81, area: 0.5153 },
      "350 kcmil": { diameter: 0.856, area: 0.5755 },
      "400 kcmil": { diameter: 0.899, area: 0.6348 },
      "500 kcmil": { diameter: 0.978, area: 0.7512 },
      "600 kcmil": { diameter: 1.083, area: 0.9212 },
      "750 kcmil": { diameter: 1.178, area: 1.0899 },
      "1000 kcmil": { diameter: 1.33, area: 1.3893 },
    },
    "Copper 2.4Kv XLP": {
      "6 STR": { diameter: 0.43, area: 0.1452 },
      "4 STR": { diameter: 0.481, area: 0.1817 },
      "2 STR": { diameter: 0.537, area: 0.2265 },
      "1 STR": { diameter: 0.574, area: 0.2588 },
      "1/0 STR": { diameter: 0.614, area: 0.2961 },
      "2/0 STR": { diameter: 0.657, area: 0.339 },
      "3/0 STR": { diameter: 0.708, area: 0.3937 },
      "4/0 STR": { diameter: 0.764, area: 0.4584 },
      "250 kcmil": { diameter: 0.83, area: 0.5411 },
      "350 kcmil": { diameter: 0.933, area: 0.6837 },
      "500 kcmil": { diameter: 1.061, area: 0.8841 },
      "750 kcmil": { diameter: 1.26, area: 1.2469 },
      "1000 kcmil": { diameter: 1.409, area: 1.5592 },
    },
    "Copper 2.4Kv EPR LSZH": {
      "2 STR": { diameter: 0.723, area: 0.4106 },
      "1 STR": { diameter: 0.762, area: 0.456 },
      "1/0 STR": { diameter: 0.802, area: 0.5052 },
      "2/0 STR": { diameter: 0.845, area: 0.5608 },
      "3/0 STR": { diameter: 0.926, area: 0.6735 },
      "4/0 STR": { diameter: 0.982, area: 0.7574 },
      "250 kcmil": { diameter: 1.098, area: 0.9469 },
      "350 kcmil": { diameter: 1.201, area: 1.1329 },
      "500 kcmil": { diameter: 1.329, area: 1.3872 },
      "750 kcmil": { diameter: 1.568, area: 1.931 },
      "1000 kcmil": { diameter: 1.717, area: 2.3154 },
    },
    "Copper 2.4Kv EPR PVC": {
      "2 STR": { diameter: 0.723, area: 0.4106 },
      "1 STR": { diameter: 0.762, area: 0.456 },
      "1/0 STR": { diameter: 0.802, area: 0.5052 },
      "2/0 STR": { diameter: 0.845, area: 0.5608 },
      "3/0 STR": { diameter: 0.926, area: 0.6735 },
      "4/0 STR": { diameter: 0.982, area: 0.7574 },
      "250 kcmil": { diameter: 1.098, area: 0.9469 },
      "350 kcmil": { diameter: 1.201, area: 1.1329 },
      "500 kcmil": { diameter: 1.329, area: 1.3872 },
      "750 kcmil": { diameter: 1.568, area: 1.931 },
      "1000 kcmil": { diameter: 1.717, area: 2.3154 },
    },
    "Copper 5kV Airport Lighting": {
      "8 STR": { diameter: 0.375, area: 0.1104 },
      "6 STR": { diameter: 0.415, area: 0.1353 },
      "4 STR": { diameter: 0.46, area: 0.1662 },
    },
    "Aluminum 5kv MV105 100%": {
      "2 STR": { diameter: 0.695, area: 0.3794 },
      "1 STR": { diameter: 0.726, area: 0.414 },
      "1/0 STR": { diameter: 0.763, area: 0.4572 },
      "2/0 STR": { diameter: 0.803, area: 0.5064 },
      "3/0 STR": { diameter: 0.85, area: 0.5675 },
      "4/0 STR": { diameter: 0.932, area: 0.6822 },
      "250 kcmil": { diameter: 0.986, area: 0.7636 },
      "350 kcmil": { diameter: 1.082, area: 0.9195 },
      "500 kcmil": { diameter: 1.202, area: 1.1347 },
      "750 kcmil": { diameter: 1.405, area: 1.5504 },
      "1000 kcmil": { diameter: 1.557, area: 1.904 },
    },
    "Aluminum 8kv MV105": {
      "6 STR": { diameter: 0.656, area: 0.338 },
      "4 STR": { diameter: 0.701, area: 0.3859 },
      "2 STR": { diameter: 0.759, area: 0.4525 },
      "1 STR": { diameter: 0.799, area: 0.5014 },
      "1/0 STR": { diameter: 0.87, area: 0.5945 },
      "2/0 STR": { diameter: 0.91, area: 0.6504 },
      "3/0 STR": { diameter: 0.96, area: 0.7238 },
      "4/0 STR": { diameter: 1.015, area: 0.8091 },
      "250 kcmil": { diameter: 1.07, area: 0.8992 },
      "350 kcmil": { diameter: 1.175, area: 1.0843 },
      "500 kcmil": { diameter: 1.3, area: 1.3273 },
      "750 kcmil": { diameter: 1.487, area: 1.7366 },
      "1000 kcmil": { diameter: 1.632, area: 2.0918 },
    },
    "Aluminum 5kv MV105 133%": {
      "2 STR": { diameter: 0.745, area: 0.4359 },
      "1 STR": { diameter: 0.776, area: 0.4729 },
      "1/0 STR": { diameter: 0.813, area: 0.5191 },
      "2/0 STR": { diameter: 0.853, area: 0.5715 },
      "3/0 STR": { diameter: 0.93, area: 0.6793 },
      "4/0 STR": { diameter: 0.982, area: 0.7574 },
      "250 kcmil": { diameter: 1.036, area: 0.843 },
      "350 kcmil": { diameter: 1.132, area: 1.0064 },
      "500 kcmil": { diameter: 1.252, area: 1.2311 },
      "600 kcmil": { diameter: 1.36, area: 1.4527 },
      "750 kcmil": { diameter: 1.455, area: 1.6627 },
      "1000 kcmil": { diameter: 1.607, area: 2.0283 },
    },
    "Aluminum 15Kv MV105 100%": {
      "2 STR": { diameter: 0.865, area: 0.5877 },
      "1 STR": { diameter: 0.896, area: 0.6305 },
      "1/0 STR": { diameter: 0.963, area: 0.7284 },
      "2/0 STR": { diameter: 1.003, area: 0.7901 },
      "3/0 STR": { diameter: 1.05, area: 0.8659 },
      "4/0 STR": { diameter: 1.102, area: 0.9538 },
      "250 kcmil": { diameter: 1.156, area: 1.0496 },
      "350 kcmil": { diameter: 1.252, area: 1.2311 },
      "500 kcmil": { diameter: 1.372, area: 1.4784 },
      "600 kcmil": { diameter: 1.48, area: 1.7203 },
      "750 kcmil": { diameter: 1.575, area: 1.9483 },
      "1000 kcmil": { diameter: 1.727, area: 2.3425 },
    },
    "Aluminum 15Kv MV105 133% PVC": {
      "2 STR": { diameter: 0.985, area: 0.762 },
      "1 STR": { diameter: 1.016, area: 0.8107 },
      "1/0 STR": { diameter: 1.053, area: 0.8709 },
      "2/0 STR": { diameter: 1.093, area: 0.9383 },
      "3/0 STR": { diameter: 1.14, area: 1.0207 },
      "4/0 STR": { diameter: 1.192, area: 1.1159 },
      "250 kcmil": { diameter: 1.246, area: 1.2193 },
      "350 kcmil": { diameter: 1.342, area: 1.4145 },
      "500 kcmil": { diameter: 1.486, area: 1.7343 },
      "600 kcmil": { diameter: 1.57, area: 1.9359 },
      "750 kcmil": { diameter: 1.665, area: 2.1773 },
      "1000 kcmil": { diameter: 1.887, area: 2.7966 },
    },
    "Aluminum 25Kv MV105 100%": {
      "1/0 STR": { diameter: 1.133, area: 1.0082 },
      "2/0 STR": { diameter: 1.173, area: 1.0807 },
      "3/0 STR": { diameter: 1.22, area: 1.169 },
      "4/0 STR": { diameter: 1.272, area: 1.2708 },
      "250 kcmil": { diameter: 1.326, area: 1.3809 },
      "350 kcmil": { diameter: 1.422, area: 1.5881 },
      "500 kcmil": { diameter: 1.542, area: 1.8675 },
      "750 kcmil": { diameter: 1.745, area: 2.3916 },
      "1000 kcmil": { diameter: 1.957, area: 3.008 },
    },
    "Aluminum 25kv MV90 133%": {
      "1 STR": { diameter: 1.15, area: 1.0387 },
      "1/0 STR": { diameter: 1.19, area: 1.1122 },
      "2/0 STR": { diameter: 1.23, area: 1.1882 },
      "3/0 STR": { diameter: 1.28, area: 1.2868 },
      "4/0 STR": { diameter: 1.335, area: 1.3998 },
      "250 kcmil": { diameter: 1.39, area: 1.5175 },
      "350 kcmil": { diameter: 1.495, area: 1.7554 },
      "500 kcmil": { diameter: 1.62, area: 2.0612 },
      "750 kcmil": { diameter: 1.878, area: 2.77 },
      "1000 kcmil": { diameter: 2.023, area: 3.2143 },
    },
    "Aluminum 35kv MV90 100%": {
      "1/0 STR": { diameter: 1.303, area: 1.3335 },
      "2/0 STR": { diameter: 1.343, area: 1.4166 },
      "3/0 STR": { diameter: 1.39, area: 1.5175 },
      "4/0 STR": { diameter: 1.442, area: 1.6331 },
      "250 kcmil": { diameter: 1.496, area: 1.7577 },
      "350 kcmil": { diameter: 1.592, area: 1.9906 },
      "500 kcmil": { diameter: 1.712, area: 2.302 },
      "750 kcmil": { diameter: 1.975, area: 3.0635 },
      "1000 kcmil": { diameter: 2.127, area: 3.5532 },
    },
    "Aluminum 35kv MV90 133%": {
      "1/0 STR": { diameter: 1.453, area: 1.6581 },
      "2/0 STR": { diameter: 1.493, area: 1.7507 },
      "3/0 STR": { diameter: 1.54, area: 1.8627 },
      "4/0 STR": { diameter: 1.592, area: 1.9906 },
      "250 kcmil": { diameter: 1.646, area: 2.1279 },
      "350 kcmil": { diameter: 1.742, area: 2.3833 },
      "500 kcmil": { diameter: 1.922, area: 2.9013 },
      "750 kcmil": { diameter: 2.125, area: 3.5466 },
      "1000 kcmil": { diameter: 2.277, area: 4.0721 },
    },
    "CU 5kV 115 mil EPR Tape PVC": {
      "2 STR": { diameter: 0.76, area: 0.4536 },
      "1 STR": { diameter: 0.799, area: 0.5014 },
      "1/0 STR": { diameter: 0.839, area: 0.5529 },
      "2/0 STR": { diameter: 0.882, area: 0.611 },
      "3/0 STR": { diameter: 0.963, area: 0.7284 },
      "4/0 STR": { diameter: 1.019, area: 0.8155 },
      "250 kcmil": { diameter: 1.074, area: 0.9059 },
      "350 kcmil": { diameter: 1.177, area: 1.088 },
      "500 kcmil": { diameter: 1.305, area: 1.3376 },
      "600 kcmil": { diameter: 1.391, area: 1.5197 },
      "750 kcmil": { diameter: 1.493, area: 1.7507 },
      "1000 kcmil": { diameter: 1.642, area: 2.1176 },
    },
    "CU 15kV 220 mil EPR Tape PVC": {
      "2 STR": { diameter: 1.0, area: 0.7854 },
      "1 STR": { diameter: 1.039, area: 0.8479 },
      "1/0 STR": { diameter: 1.079, area: 0.9144 },
      "2/0 STR": { diameter: 1.122, area: 0.9887 },
      "3/0 STR": { diameter: 1.173, area: 1.0807 },
      "4/0 STR": { diameter: 1.229, area: 1.1863 },
      "250 kcmil": { diameter: 1.284, area: 1.2949 },
      "350 kcmil": { diameter: 1.387, area: 1.5109 },
      "500 kcmil": { diameter: 1.515, area: 1.8027 },
      "600 kcmil": { diameter: 1.601, area: 2.0131 },
      "750 kcmil": { diameter: 1.703, area: 2.2778 },
      "1000 kcmil": { diameter: 1.912, area: 2.8712 },
      "1250 kcmil": { diameter: 2.08, area: 3.3979 },
      "1500 kcmil": { diameter: 2.23, area: 3.9057 },
      "2000 kcmil": { diameter: 2.443, area: 4.6875 },
    },
    "CU 25kV 320 mil EPR Tape PVC": {
      "1 STR": { diameter: 1.24, area: 1.2076 },
      "1/0 STR": { diameter: 1.28, area: 1.2868 },
      "2/0 STR": { diameter: 1.324, area: 1.3768 },
      "3/0 STR": { diameter: 1.374, area: 1.4827 },
      "4/0 STR": { diameter: 1.416, area: 1.5748 },
      "250 kcmil": { diameter: 1.468, area: 1.6926 },
      "350 kcmil": { diameter: 1.567, area: 1.9285 },
      "500 kcmil": { diameter: 1.752, area: 2.4108 },
      "600 kcmil": { diameter: 1.862, area: 2.723 },
      "750 kcmil": { diameter: 1.964, area: 3.0295 },
      "1000 kcmil": { diameter: 2.113, area: 3.5066 },
    },
    "CU 35kV 420 mil EPR Tape PVC": {
      "1/0 STR": { diameter: 1.48, area: 1.7203 },
      "2/0 STR": { diameter: 1.524, area: 1.8241 },
      "3/0 STR": { diameter: 1.574, area: 1.9458 },
      "4/0 STR": { diameter: 1.63, area: 2.0867 },
      "250 kcmil": { diameter: 1.728, area: 2.3452 },
      "350 kcmil": { diameter: 1.827, area: 2.6216 },
      "500 kcmil": { diameter: 1.952, area: 2.9926 },
      "600 kcmil": { diameter: 2.061, area: 3.3362 },
      "750 kcmil": { diameter: 2.164, area: 3.6779 },
      "1000 kcmil": { diameter: 2.313, area: 4.2019 },
      "1250 kcmil": { diameter: 2.45, area: 4.7144 },
    },
    "AL 5kV 115 mil EPR Tape PVC": {
      "2 STR": { diameter: 0.745, area: 0.4359 },
      "1 STR": { diameter: 0.776, area: 0.4729 },
      "1/0 STR": { diameter: 0.813, area: 0.5191 },
      "2/0 STR": { diameter: 0.853, area: 0.5715 },
      "3/0 STR": { diameter: 0.93, area: 0.6793 },
      "4/0 STR": { diameter: 0.982, area: 0.7574 },
      "250 kcmil": { diameter: 1.036, area: 0.843 },
      "350 kcmil": { diameter: 1.132, area: 1.0064 },
      "500 kcmil": { diameter: 1.252, area: 1.2311 },
      "600 kcmil": { diameter: 1.36, area: 1.4527 },
      "750 kcmil": { diameter: 1.455, area: 1.6627 },
      "1000 kcmil": { diameter: 1.607, area: 2.0283 },
    },
    "AL 15kV 220 mil EPR Tape PVC": {
      "2 STR": { diameter: 0.985, area: 0.762 },
      "1 STR": { diameter: 1.016, area: 0.8107 },
      "1/0 STR": { diameter: 1.053, area: 0.8709 },
      "2/0 STR": { diameter: 1.093, area: 0.9383 },
      "3/0 STR": { diameter: 1.14, area: 1.0207 },
      "4/0 STR": { diameter: 1.192, area: 1.1159 },
      "250 kcmil": { diameter: 1.246, area: 1.2193 },
      "350 kcmil": { diameter: 1.342, area: 1.4145 },
      "500 kcmil": { diameter: 1.462, area: 1.6787 },
      "600 kcmil": { diameter: 1.57, area: 1.9359 },
      "750 kcmil": { diameter: 1.665, area: 2.1773 },
      "1000 kcmil": { diameter: 1.877, area: 2.7671 },
    },
    "AL 25kV 320 mil EPR Tape PVC": {
      "1/0 STR": { diameter: 1.254, area: 1.2351 },
      "2/0 STR": { diameter: 1.294, area: 1.3151 },
      "3/0 STR": { diameter: 1.34, area: 1.4103 },
      "4/0 STR": { diameter: 1.393, area: 1.524 },
      "250 kcmil": { diameter: 1.446, area: 1.6422 },
      "350 kcmil": { diameter: 1.541, area: 1.8651 },
      "500 kcmil": { diameter: 1.744, area: 2.3888 },
      "750 kcmil": { diameter: 1.926, area: 2.9134 },
      "1000 kcmil": { diameter: 2.056, area: 3.32 },
      "1250 kcmil": { diameter: 2.254, area: 3.9902 },
    },
    "AL 35kV 420 mil EPR Tape PVC": {
      "1/0 STR": { diameter: 1.454, area: 1.6604 },
      "2/0 STR": { diameter: 1.494, area: 1.753 },
      "3/0 STR": { diameter: 1.541, area: 1.8651 },
      "4/0 STR": { diameter: 1.593, area: 1.9931 },
      "250 kcmil": { diameter: 1.646, area: 2.1279 },
      "350 kcmil": { diameter: 1.802, area: 2.5503 },
      "500 kcmil": { diameter: 1.944, area: 2.9681 },
      "750 kcmil": { diameter: 2.126, area: 3.5499 },
      "1000 kcmil": { diameter: 2.278, area: 4.0757 },
      "1250 kcmil": { diameter: 2.471, area: 4.7955 },
    },
  },
  "UTILITY": {
    "AL 600V UD (USE-2)": {
      "6 STR": { diameter: 0.298, area: 0.0697 },
      "4 STR": { diameter: 0.345, area: 0.0935 },
      "2 STR": { diameter: 0.403, area: 0.1276 },
      "1 STR": { diameter: 0.473, area: 0.1757 },
      "1/0 STR": { diameter: 0.512, area: 0.2059 },
      "2/0 STR": { diameter: 0.555, area: 0.2419 },
      "3/0 STR": { diameter: 0.603, area: 0.2856 },
      "4/0 STR": { diameter: 0.658, area: 0.34 },
      "250 STR": { diameter: 0.732, area: 0.4208 },
      "300 STR": { diameter: 0.784, area: 0.4827 },
      "350 STR": { diameter: 0.831, area: 0.5424 },
      "500 STR": { diameter: 0.98, area: 0.7543 },
      "600 STR": { diameter: 1.086, area: 0.9263 },
      "700 STR": { diameter: 1.155, area: 1.0477 },
      "750 STR": { diameter: 1.188, area: 1.1085 },
      "1000 STR": { diameter: 1.337, area: 1.404 },
    },
    "AL 15kV 175 mil (100%) CN PE JKT": {
      "2 SOL": { diameter: 0.961, area: 0.7253 },
      "2 STR": { diameter: 0.986, area: 0.7636 },
      "1 SOL": { diameter: 0.993, area: 0.7744 },
      "1 STR": { diameter: 1.026, area: 0.8268 },
      "1/0 SOL": { diameter: 1.028, area: 0.83 },
      "1/0 STR": { diameter: 1.056, area: 0.8758 },
      "2/0 STR": { diameter: 1.098, area: 0.9469 },
      "3/0 STR": { diameter: 1.146, area: 1.0315 },
      "4/0 STR": { diameter: 1.234, area: 1.196 },
      "250 STR": { diameter: 1.346, area: 1.4229 },
      "350 STR": { diameter: 1.396, area: 1.5306 },
      "500 STR": { diameter: 1.521, area: 1.817 },
      "750 STR": { diameter: 1.798, area: 2.539 },
      "1000 STR": { diameter: 1.988, area: 3.104 },
    },
    "AL 15kV 220 mil (133%) CN PE JKT": {
      "2 SOL": { diameter: 1.053, area: 0.8709 },
      "2 STR": { diameter: 1.078, area: 0.9127 },
      "1 SOL": { diameter: 1.086, area: 0.9263 },
      "1 STR": { diameter: 1.118, area: 0.9817 },
      "1/0 SOL": { diameter: 1.121, area: 0.987 },
      "1/0 STR": { diameter: 1.148, area: 1.0351 },
      "2/0 STR": { diameter: 1.191, area: 1.1141 },
      "3/0 STR": { diameter: 1.238, area: 1.2037 },
      "4/0 STR": { diameter: 1.327, area: 1.383 },
      "250 STR": { diameter: 1.459, area: 1.6719 },
      "350 STR": { diameter: 1.486, area: 1.7343 },
      "500 STR": { diameter: 1.613, area: 2.0434 },
      "750 STR": { diameter: 1.891, area: 2.8085 },
      "1000 STR": { diameter: 2.11, area: 3.4967 },
    },
    "AL 25kV 260 mil (100%) CN PE JKT": {
      "1 SOL": { diameter: 1.158, area: 1.0532 },
      "1 STR": { diameter: 1.188, area: 1.1085 },
      "1/0 SOL": { diameter: 1.193, area: 1.1178 },
      "1/0 STR": { diameter: 1.218, area: 1.1652 },
      "2/0 STR": { diameter: 1.263, area: 1.2528 },
      "3/0 STR": { diameter: 1.311, area: 1.3499 },
      "4/0 STR": { diameter: 1.419, area: 1.5814 },
      "250 STR": { diameter: 1.531, area: 1.8409 },
      "350 STR": { diameter: 1.558, area: 1.9064 },
      "500 STR": { diameter: 1.74, area: 2.3779 },
      "750 STR": { diameter: 1.963, area: 3.0264 },
      "1000 STR": { diameter: 2.18, area: 3.7325 },
    },
    "AL 28kV 280 mil (100%) CN PE JKT": {
      "1 SOL": { diameter: 1.198, area: 1.1272 },
      "1 STR": { diameter: 1.231, area: 1.1902 },
      "1/0 SOL": { diameter: 1.233, area: 1.194 },
      "1/0 STR": { diameter: 1.261, area: 1.2489 },
      "2/0 STR": { diameter: 1.303, area: 1.3335 },
      "3/0 STR": { diameter: 1.351, area: 1.4335 },
      "4/0 STR": { diameter: 1.459, area: 1.6719 },
      "250 STR": { diameter: 1.571, area: 1.9384 },
      "350 STR": { diameter: 1.601, area: 2.0131 },
      "500 STR": { diameter: 1.78, area: 2.4885 },
      "750 STR": { diameter: 2.033, area: 3.2461 },
      "1000 STR": { diameter: 2.223, area: 3.8812 },
    },
    "AL 35kV 345 mil (100%) CN PE JKT": {
      "1/0 SOL": { diameter: 1.388, area: 1.5131 },
      "1/0 STR": { diameter: 1.413, area: 1.5681 },
      "2/0 STR": { diameter: 1.458, area: 1.6696 },
      "3/0 STR": { diameter: 1.503, area: 1.7742 },
      "4/0 STR": { diameter: 1.592, area: 1.9906 },
      "250 STR": { diameter: 1.758, area: 2.4273 },
      "350 STR": { diameter: 1.787, area: 2.5081 },
      "500 STR": { diameter: 1.912, area: 2.8712 },
      "750 STR": { diameter: 2.166, area: 3.6847 },
      "1000 STR": { diameter: 2.355, area: 4.3558 },
    },
    "CU 15kV 175 mil (100%) CN PE JKT": {
      "2 SOL": { diameter: 0.961, area: 0.7253 },
      "2 STR": { diameter: 0.986, area: 0.7636 },
      "1 SOL": { diameter: 0.993, area: 0.7744 },
      "1 STR": { diameter: 1.026, area: 0.8268 },
      "1/0 SOL": { diameter: 1.028, area: 0.83 },
      "1/0 STR": { diameter: 1.066, area: 0.8925 },
      "2/0 STR": { diameter: 1.142, area: 1.0243 },
      "3/0 STR": { diameter: 1.194, area: 1.1197 },
      "4/0 STR": { diameter: 1.291, area: 1.309 },
      "250 STR": { diameter: 1.346, area: 1.4229 },
      "350 STR": { diameter: 1.429, area: 1.6038 },
      "500 STR": { diameter: 1.554, area: 1.8967 },
      "750 STR": { diameter: 1.84, area: 2.659 },
    },
    "CU 15kV 220 mil (133%) CN PE JKT": {
      "2 SOL": { diameter: 1.053, area: 0.8709 },
      "2 STR": { diameter: 1.078, area: 0.9127 },
      "1 SOL": { diameter: 1.086, area: 0.9263 },
      "1 STR": { diameter: 1.118, area: 0.9817 },
      "1/0 SOL": { diameter: 1.121, area: 0.987 },
      "1/0 STR": { diameter: 1.158, area: 1.0532 },
      "2/0 STR": { diameter: 1.234, area: 1.196 },
      "3/0 STR": { diameter: 1.284, area: 1.2949 },
      "4/0 STR": { diameter: 1.384, area: 1.5044 },
      "250 STR": { diameter: 1.459, area: 1.6719 },
      "350 STR": { diameter: 1.519, area: 1.8122 },
      "500 STR": { diameter: 1.647, area: 2.1305 },
      "750 STR": { diameter: 1.933, area: 2.9346 },
    },
    "CU 25kV 260 mil (100%) CN PE JKT": {
      "1 SOL": { diameter: 1.158, area: 1.0532 },
      "1 STR": { diameter: 1.188, area: 1.1085 },
      "1/0 SOL": { diameter: 1.193, area: 1.1178 },
      "1/0 STR": { diameter: 1.228, area: 1.1844 },
      "2/0 STR": { diameter: 1.307, area: 1.3417 },
      "3/0 STR": { diameter: 1.357, area: 1.4463 },
      "4/0 STR": { diameter: 1.474, area: 1.7064 },
      "250 STR": { diameter: 1.531, area: 1.8409 },
      "350 STR": { diameter: 1.592, area: 1.9906 },
      "500 STR": { diameter: 1.773, area: 2.4689 },
      "750 STR": { diameter: 2.005, area: 3.1573 },
    },
    "CU 28kV 280 mil (100%) CN PE JKT": {
      "1 SOL": { diameter: 1.198, area: 1.1272 },
      "1 STR": { diameter: 1.231, area: 1.1902 },
      "1/0 SOL": { diameter: 1.233, area: 1.194 },
      "1/0 STR": { diameter: 1.271, area: 1.2688 },
      "2/0 STR": { diameter: 1.347, area: 1.425 },
      "3/0 STR": { diameter: 1.419, area: 1.5814 },
      "4/0 STR": { diameter: 1.516, area: 1.805 },
      "250 STR": { diameter: 1.571, area: 1.9384 },
      "350 STR": { diameter: 1.634, area: 2.097 },
      "500 STR": { diameter: 1.813, area: 2.5816 },
      "750 STR": { diameter: 2.075, area: 3.3816 },
    },
    "CU 35kV 345 mil (100%) CN PE JKT": {
      "1/0 SOL": { diameter: 1.388, area: 1.5131 },
      "1/0 STR": { diameter: 1.423, area: 1.5904 },
      "2/0 STR": { diameter: 1.502, area: 1.7719 },
      "3/0 STR": { diameter: 1.552, area: 1.8918 },
      "4/0 STR": { diameter: 1.649, area: 2.1357 },
      "250 STR": { diameter: 1.758, area: 2.4273 },
      "350 STR": { diameter: 1.821, area: 2.6044 },
      "500 STR": { diameter: 1.946, area: 2.9742 },
      "750 STR": { diameter: 2.208, area: 3.829 },
    },
    "AL 15kV 175 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.388, area: 1.5131 },
      "500 STR": { diameter: 1.513, area: 1.7979 },
      "750 STR": { diameter: 1.703, area: 2.2778 },
      "1000 STR": { diameter: 1.916, area: 2.8832 },
    },
    "AL 15kV 220 mil (133%) LCT PE JKT": {
      "350 STR": { diameter: 1.478, area: 1.7157 },
      "500 STR": { diameter: 1.605, area: 2.0232 },
      "750 STR": { diameter: 1.861, area: 2.7201 },
      "1000 STR": { diameter: 2.009, area: 3.1699 },
    },
    "AL 25kV 260 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.55, area: 1.8869 },
      "500 STR": { diameter: 1.678, area: 2.2114 },
      "750 STR": { diameter: 1.934, area: 2.9377 },
      "1000 STR": { diameter: 2.079, area: 3.3947 },
    },
    "AL 28kV 280 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.593, area: 1.9931 },
      "500 STR": { diameter: 1.718, area: 2.3181 },
      "750 STR": { diameter: 1.974, area: 3.0604 },
      "1000 STR": { diameter: 2.121, area: 3.5332 },
    },
    "AL 35kV 345 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.725, area: 2.3371 },
      "500 STR": { diameter: 1.916, area: 2.8832 },
      "750 STR": { diameter: 2.106, area: 3.4834 },
      "1000 STR": { diameter: 2.254, area: 3.9902 },
    },
    "CU 15kV 175 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.388, area: 1.5131 },
      "500 STR": { diameter: 1.513, area: 1.7979 },
      "750 STR": { diameter: 1.703, area: 2.2778 },
      "1000 STR": { diameter: 1.916, area: 2.8832 },
    },
    "CU 15kV 220 mil (133%) LCT PE JKT": {
      "350 STR": { diameter: 1.478, area: 1.7157 },
      "500 STR": { diameter: 1.605, area: 2.0232 },
      "750 STR": { diameter: 1.861, area: 2.7201 },
      "1000 STR": { diameter: 2.009, area: 3.1699 },
    },
    "CU 25kV 260 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.55, area: 1.8869 },
      "500 STR": { diameter: 1.678, area: 2.2114 },
      "750 STR": { diameter: 1.934, area: 2.9377 },
      "1000 STR": { diameter: 2.079, area: 3.3947 },
    },
    "CU 28kV 280 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.593, area: 1.9931 },
      "500 STR": { diameter: 1.718, area: 2.3181 },
      "750 STR": { diameter: 1.974, area: 3.0604 },
      "1000 STR": { diameter: 2.121, area: 3.5332 },
    },
    "CU 35kV 345 mil (100%) LCT PE JKT": {
      "350 STR": { diameter: 1.725, area: 2.3371 },
      "500 STR": { diameter: 1.916, area: 2.8832 },
      "750 STR": { diameter: 2.106, area: 3.4834 },
      "1000 STR": { diameter: 2.254, area: 3.9902 },
    },
  },
};



type ConductorRow = {
  id: number;
  wireType: string;
  size: string;
  count: string;
  customDiameter: string;
};

function parseWireSubject(subject: string) {
  const subjUpper = (subject || "").toUpperCase();

  let size = "";
  let count = 1;

  const kcmilMatch = subjUpper.match(/(\d+)\s*KCMIL/i);
  if (kcmilMatch) {
    size = `${kcmilMatch[1]} kcmil`;
  } else {
    // Match standard branch sizes (14/2, 12/3, 10/2, etc.)
    const awgMatch = subjUpper.match(/#(14|12|10|8|6|4|3|2|1)\/(\d+)/);
    if (awgMatch) {
      size = `${awgMatch[1]} STR`;
      count = parseInt(awgMatch[2]) || 1;
    } else {
      // Match ought sizes (1/0, 2/0, etc.) or single wires (#8, #10)
      const singleAwgMatch = subjUpper.match(/#(\d+\/\d+|\d+)/);
      if (singleAwgMatch) {
        const rawNum = singleAwgMatch[1];
        if (rawNum.includes("/")) {
          size = `${rawNum} STR`;
        } else {
          const isSol = subjUpper.includes("SOL");
          size = `${rawNum} ${isSol ? "SOL" : "STR"}`;
        }
      }
    }
  }

  // Default wireType is "Copper THHN"
  let wireType = "Copper THHN";
  if (subjUpper.includes("XHHW")) {
    wireType = "Copper XHHW";
  } else if (subjUpper.includes("RHH") || subjUpper.includes("USE")) {
    wireType = "Copper RHH-USE";
  }

  // Aluminum detection
  if (subjUpper.includes("AL ") || subjUpper.includes("ALUMINUM")) {
    if (wireType === "Copper THHN") wireType = "Aluminum THHN";
    else if (wireType === "Copper XHHW") wireType = "Aluminum XHHW";
    else if (wireType === "Copper RHH-USE") wireType = "Aluminum RHH-USE";
  }

  return { size, count, wireType };
}

function getWireSizeNumericalValue(sizeStr: string): number {
  const size = sizeStr.split(" ")[0] || "";
  const sizeMap: Record<string, number> = {
    "14": 1,
    "12": 2,
    "10": 3,
    "8": 4,
    "6": 5,
    "4": 6,
    "3": 7,
    "2": 8,
    "1": 9,
    "1/0": 10,
    "2/0": 11,
    "3/0": 12,
    "4/0": 13,
    "250": 14,
    "300": 15,
    "350": 16,
    "400": 17,
    "500": 18,
    "600": 19,
    "700": 20,
    "750": 21,
    "800": 22,
    "900": 23,
    "1000": 24,
  };
  return sizeMap[size] || 0;
}

function getNECGroundSize(largestPhaseSize: string): string {
  const size = largestPhaseSize.split(" ")[0] || "";
  if (size === "14") return "14 STR";
  if (size === "12") return "12 STR";
  if (size === "10") return "10 STR";
  if (size === "8") return "10 STR";
  if (["6", "4", "3", "2", "1"].includes(size)) return "10 STR";
  if (["1/0", "2/0"].includes(size)) return "6 STR";
  if (["3/0", "4/0", "250"].includes(size)) return "4 STR";
  return "3 STR";
}

function calculatePackageFillForTab(p: any, tab: "NEC" | "UTILITY") {
  // 1. Find conduit markup
  const conduitMarkup = p.markups?.find((m: any) => m.role === "conduit");
  if (!conduitMarkup) return null;

  // Parse conduit size and type
  let size = (conduitMarkup.conduit_size || "").trim();
  size = size.replace(/\s+/g, "-");

  let type = (conduitMarkup.conduit_type || "").trim().toUpperCase();
  let conduitTypeKey = "EMT"; // Default
  if (type.includes("PVC")) {
    conduitTypeKey = "PVC Sch 40 & HDPE";
  } else if (type.includes("EMT")) {
    conduitTypeKey = "EMT";
  } else if (type.includes("RMC") || type.includes("GRC")) {
    conduitTypeKey = "RMC (GRC)";
  } else if (type.includes("IMC")) {
    conduitTypeKey = "IMC";
  } else if (type.includes("FMC")) {
    conduitTypeKey = "Flex FMC";
  }

  // Lookup in specified tab, fallback to other tab
  let conduitInfo = CONDUIT_DATA[tab]?.[conduitTypeKey]?.[size];
  if (!conduitInfo) {
    const otherTab = tab === "NEC" ? "UTILITY" : "NEC";
    conduitInfo = CONDUIT_DATA[otherTab]?.[conduitTypeKey]?.[size];
  }

  const conduitArea = conduitInfo ? Math.PI * Math.pow(conduitInfo.insideDiameter / 2, 2) : 0;

  // 2. Parse wire/mc_cable markups
  const wireMarkups = p.markups?.filter(
    (m: any) => m.role === "wire" || m.role === "mc_cable"
  ) || [];

  const parsedConductors: Array<{
    wireType: string;
    size: string;
    count: number;
    label: string;
    diameter: number;
    area: number;
  }> = [];

  let largestPhaseSizeNum = 0;
  let largestPhaseSizeStr = "12 STR"; // Default/fallback

  // First pass: phase wires
  wireMarkups.forEach((m: any) => {
    const subject = m.subject || "";
    if (subject.toUpperCase().includes("GREEN")) return;

    const parsed = parseWireSubject(subject);
    if (parsed.size) {
      // Lookup wire specs in specified tab, fallback to other tab
      let specs = WIRE_DATA[tab]?.[parsed.wireType]?.[parsed.size];
      if (!specs) {
        const otherTab = tab === "NEC" ? "UTILITY" : "NEC";
        specs = WIRE_DATA[otherTab]?.[parsed.wireType]?.[parsed.size];
      }

      if (specs) {
        parsedConductors.push({
          wireType: parsed.wireType,
          size: parsed.size,
          count: parsed.count,
          label: `${parsed.count} x ${parsed.size} ${parsed.wireType.replace("Copper ", "").replace("Aluminum ", "")}`,
          diameter: specs.diameter,
          area: specs.area,
        });

        const sizeNum = getWireSizeNumericalValue(parsed.size);
        if (sizeNum > largestPhaseSizeNum) {
          largestPhaseSizeNum = sizeNum;
          largestPhaseSizeStr = parsed.size;
        }
      }
    }
  });

  // Second pass: ground wires
  wireMarkups.forEach((m: any) => {
    const subject = m.subject || "";
    if (!subject.toUpperCase().includes("GREEN")) return;

    let parsed = parseWireSubject(subject);
    if (!parsed.size) {
      parsed.size = getNECGroundSize(largestPhaseSizeStr);
    }

    // Lookup ground specs in specified tab, fallback to other tab
    let specs = WIRE_DATA[tab]?.[parsed.wireType]?.[parsed.size];
    if (!specs) {
      const otherTab = tab === "NEC" ? "UTILITY" : "NEC";
      specs = WIRE_DATA[otherTab]?.[parsed.wireType]?.[parsed.size];
    }

    if (specs) {
      parsedConductors.push({
        wireType: parsed.wireType,
        size: parsed.size,
        count: parsed.count,
        label: `${parsed.count} x ${parsed.size} ${parsed.wireType.replace("Copper ", "").replace("Aluminum ", "")} (Ground)`,
        diameter: specs.diameter,
        area: specs.area,
      });
    }
  });

  // 3. Totals
  let totalWireCount = 0;
  let totalWireArea = 0;
  parsedConductors.forEach((cond) => {
    totalWireCount += cond.count;
    totalWireArea += cond.area * cond.count;
  });

  let maxAllowedPercent = 40;
  if (tab === "NEC") {
    if (totalWireCount === 1) maxAllowedPercent = 53;
    else if (totalWireCount === 2) maxAllowedPercent = 31;
    else maxAllowedPercent = 40;
  } else {
    maxAllowedPercent = 60;
  }

  const fillPercent = conduitArea > 0 ? (totalWireArea / conduitArea) * 100 : 0;
  const compliant = fillPercent <= maxAllowedPercent;

  return {
    conduitTypeKey,
    conduitSizeNormalized: size,
    conduitDisplay: `${conduitMarkup.conduit_size || size} ${conduitTypeKey}`,
    conductorsList: parsedConductors,
    conductorsDisplay: parsedConductors.map((c) => c.label).join(", ") || "No conductors",
    totalWireCount,
    fillPercent,
    maxAllowedPercent,
    compliant,
    conduitArea,
  };
}

export default function ConduitCalculator() {
  const [activeTab, setActiveTab] = useState<"NEC" | "UTILITY">("NEC");
  const [conduitType, setConduitType] = useState<string>("EMT");
  const [conduitSize, setConduitSize] = useState<string>('1/2"');

  const [rows, setRows] = useState<ConductorRow[]>([
    { id: 1, wireType: "Copper THHN", size: "12 STR", count: "1", customDiameter: "" }
  ]);

  const [calculationResult, setCalculationResult] = useState<{
    fillPercent: number;
    conduitArea: number;
    totalWireArea: number;
    maxAllowedPercent: number;
    maxAllowedArea: number;
    compliant: boolean;
    totalWireCount: number;
    jamRatio: number;
    jamStatus: "critical" | "warning" | "safe" | "none";
  } | null>(null);

  const [nextRowId, setNextRowId] = useState(2);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectPackages, setProjectPackages] = useState<any[]>([]);
  const [loadingProject, setLoadingProject] = useState<boolean>(false);
  const [openFailedConduits, setOpenFailedConduits] = useState<boolean>(true);
  const [openPassedConduits, setOpenPassedConduits] = useState<boolean>(false);

  // Available sizes for the selected conduit type
  const availableConduitSizes = useMemo(() => {
    return Object.keys(CONDUIT_DATA[activeTab]?.[conduitType] || {});
  }, [activeTab, conduitType]);

  // Adjust conduit type and wire types when tab changes
  useEffect(() => {
    const firstType = Object.keys(CONDUIT_DATA[activeTab] || {})[0] || "";
    setConduitType(firstType);
    
    const firstWireType = Object.keys(WIRE_DATA[activeTab] || {})[0] || "";
    setRows(prevRows => prevRows.map(row => {
      if (row.wireType === "User - Defined") {
        return row;
      }
      const sizes = Object.keys(WIRE_DATA[activeTab]?.[firstWireType] || {});
      const firstSize = sizes[0] || "";
      return {
        ...row,
        wireType: firstWireType,
        size: firstSize
      };
    }));
  }, [activeTab]);

  // Adjust conduit size if selected size is not available for new type
  useEffect(() => {
    if (availableConduitSizes.length > 0 && !availableConduitSizes.includes(conduitSize)) {
      setConduitSize(availableConduitSizes[0]);
    }
  }, [conduitType, availableConduitSizes, conduitSize]);

  // Handle adding conductor rows
  const handleAddRow = () => {
    const firstWireType = Object.keys(WIRE_DATA[activeTab] || {})[0] || "";
    const sizes = Object.keys(WIRE_DATA[activeTab]?.[firstWireType] || {});
    const firstSize = sizes[0] || "";
    setRows([
      ...rows,
      { id: nextRowId, wireType: firstWireType, size: firstSize, count: "1", customDiameter: "" }
    ]);
    setNextRowId(nextRowId + 1);
  };

  // Handle removing the last conductor row
  const handleRemoveRow = () => {
    if (rows.length > 1) {
      setRows(rows.slice(0, -1));
    }
  };

  // Update field value on row
  const handleRowChange = (id: number, field: keyof ConductorRow, value: string) => {
    setRows(
      rows.map((row) => {
        if (row.id === id) {
          const updated = { ...row, [field]: value };
          if (field === "wireType") {
            if (value !== "User - Defined") {
              updated.customDiameter = "";
              const sizes = Object.keys(WIRE_DATA[activeTab]?.[value] || {});
              updated.size = sizes[0] || "";
            } else {
              updated.size = "";
            }
          }
          return updated;
        }
        return row;
      })
    );
  };

  // Perform fill calculations
  const calculateFill = () => {
    const conduitInfo = CONDUIT_DATA[activeTab]?.[conduitType]?.[conduitSize];
    if (!conduitInfo) return;

    const conduitId = conduitInfo.insideDiameter;
    const conduitArea = Math.PI * Math.pow(conduitId / 2, 2);

    let totalWireArea = 0;
    let totalWireCount = 0;
    let maxDiameter = 0;

    for (const row of rows) {
      const countVal = parseInt(row.count) || 0;
      if (countVal <= 0) continue;

      totalWireCount += countVal;

      let diameter = 0;
      let area = 0;

      if (row.wireType === "User - Defined") {
        diameter = parseFloat(row.customDiameter) || 0;
        area = Math.PI * Math.pow(diameter / 2, 2);
      } else {
        const wireSpecs = WIRE_DATA[activeTab]?.[row.wireType]?.[row.size];
        if (wireSpecs) {
          diameter = wireSpecs.diameter;
          area = wireSpecs.area;
        }
      }

      totalWireArea += area * countVal;
      if (diameter > maxDiameter) {
        maxDiameter = diameter;
      }
    }

    // Determine NEC or Utility limits
    let maxAllowedPercent = 40; // Default NEC for 3+ conductors
    if (activeTab === "NEC") {
      if (totalWireCount === 1) {
        maxAllowedPercent = 53;
      } else if (totalWireCount === 2) {
        maxAllowedPercent = 31;
      } else {
        maxAllowedPercent = 40;
      }
    } else {
      // UTILITY tab
      maxAllowedPercent = 60;
    }

    const fillPercent = conduitArea > 0 ? (totalWireArea / conduitArea) * 100 : 0;
    const maxAllowedArea = (maxAllowedPercent / 100) * conduitArea;
    const compliant = fillPercent <= maxAllowedPercent;

    // Jam Probability ratio calculation (relevant for 3+ conductors)
    let jamRatio = 0;
    let jamStatus: "critical" | "warning" | "safe" | "none" = "none";

    if (totalWireCount >= 3 && maxDiameter > 0) {
      // jam ratio = D_inner / d_outer (adjusted by 1.05 factor for bends)
      jamRatio = conduitId / (maxDiameter * 1.05);

      if (jamRatio >= 2.8 && jamRatio <= 3.2) {
        jamStatus = "critical"; // critical wedging probability
      } else if (jamRatio > 2.5 && jamRatio < 3.5) {
        jamStatus = "warning";
      } else {
        jamStatus = "safe";
      }
    }

    setCalculationResult({
      fillPercent,
      conduitArea,
      totalWireArea,
      maxAllowedPercent,
      maxAllowedArea,
      compliant,
      totalWireCount,
      jamRatio,
      jamStatus
    });
  };

  // Run calculation immediately on load or tab/conduit/row changes
  useEffect(() => {
    calculateFill();
  }, [activeTab, conduitType, conduitSize, rows]);

  // Load active project packages from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedId = localStorage.getItem("active_project_id");
      if (savedId) {
        setActiveProjectId(savedId);
        setLoadingProject(true);
        const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8002";
        fetch(`${API_BASE_URL}/api/projects/${savedId}/item-packages`)
          .then((res) => {
            if (!res.ok) throw new Error("Failed to load packages");
            return res.json();
          })
          .then((data) => {
            setProjectPackages(data.packages || []);
          })
          .catch((err) => {
            console.error("Failed to load project packages:", err);
          })
          .finally(() => {
            setLoadingProject(false);
          });
      }
    }
  }, []);

  // Parse and calculate conduit fills for active project packages
  const conduitFills = useMemo(() => {
    if (projectPackages.length === 0) return [];

    return projectPackages
      .filter((p: any) => p.package_type === "conduit_package")
      .map((p: any) => {
        const necResult = calculatePackageFillForTab(p, "NEC");
        const utilityResult = calculatePackageFillForTab(p, "UTILITY");

        if (!necResult) return null;

        return {
          packageKey: p.package_key,
          conduitTypeKey: necResult.conduitTypeKey,
          conduitSizeNormalized: necResult.conduitSizeNormalized,
          conduitDisplay: necResult.conduitDisplay,
          conductorsList: necResult.conductorsList,
          conductorsDisplay: necResult.conductorsDisplay,
          totalWireCount: necResult.totalWireCount,
          
          necFillPercent: necResult.fillPercent,
          necMaxAllowedPercent: necResult.maxAllowedPercent,
          necCompliant: necResult.compliant,
          necConduitArea: necResult.conduitArea,

          utilityFillPercent: utilityResult ? utilityResult.fillPercent : 0,
          utilityMaxAllowedPercent: utilityResult ? utilityResult.maxAllowedPercent : 60,
          utilityCompliant: utilityResult ? utilityResult.compliant : true,
          utilityConduitArea: utilityResult ? utilityResult.conduitArea : 0,
        };
      })
      .filter((item) => item !== null);
  }, [projectPackages]);

  const handleLoadPackage = (item: any) => {
    // Determine which tab is most appropriate for the loaded package
    let bestTab: "NEC" | "UTILITY" = activeTab;
    const isConduitInUtility = CONDUIT_DATA["UTILITY"]?.[item.conduitTypeKey]?.[item.conduitSizeNormalized] !== undefined;
    const allWiresInUtility = item.conductorsList.every(
      (cond: any) => WIRE_DATA["UTILITY"]?.[cond.wireType]?.[cond.size] !== undefined
    );

    if (!isConduitInUtility || !allWiresInUtility) {
      bestTab = "NEC";
    }

    setActiveTab(bestTab);

    // Set conduit details
    setConduitType(item.conduitTypeKey);
    setConduitSize(item.conduitSizeNormalized);

    // Map conductors to rows
    const newRows = item.conductorsList.map((cond: any, i: number) => ({
      id: i + 1,
      wireType: cond.wireType,
      size: cond.size,
      count: cond.count.toString(),
      customDiameter: "",
    }));

    setRows(newRows);
    setNextRowId(newRows.length + 1);
    
    // Smoothly scroll back to top manual calculator form
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="min-h-screen bg-[#F0F2F5] p-6 text-slate-800 font-sans">
      <div className="mx-auto max-w-[1400px]">
        {/* Navigation Top Bar */}
        <div className="mb-6 flex justify-between items-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 transition duration-150 shadow-sm"
          >
            ← Back to XML Validator
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Conduit Fill Calculator
          </h1>
        </div>

        {/* Outer Frame Grid */}
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Inputs Section (Left Side) */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {/* NEC / UTILITY Tabs */}
            <div className="flex border-b border-slate-200">
              <button
                onClick={() => setActiveTab("NEC")}
                className={`flex-1 py-4 text-center text-sm font-bold tracking-wider transition ${
                  activeTab === "NEC"
                    ? "bg-[#4B5563] text-white"
                    : "bg-slate-50 text-slate-500 hover:text-slate-900 border-r border-slate-200"
                }`}
              >
                NEC
              </button>
              <button
                onClick={() => setActiveTab("UTILITY")}
                className={`flex-1 py-4 text-center text-sm font-bold tracking-wider transition ${
                  activeTab === "UTILITY"
                    ? "bg-[#4B5563] text-white"
                    : "bg-slate-50 text-slate-500 hover:text-slate-900"
                }`}
              >
                UTILITY
              </button>
            </div>

            {/* Input Form Body */}
            <div className="p-6">
              {/* Conduit Type & Size Row */}
              <div className="mb-8 grid gap-4 sm:grid-cols-12 items-center">
                <label className="sm:col-span-2 text-sm font-semibold text-slate-700">
                  Conduit
                </label>
                
                <div className="sm:col-span-5">
                  <select
                    value={conduitType}
                    onChange={(e) => setConduitType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none shadow-sm"
                  >
                    {Object.keys(CONDUIT_DATA[activeTab] || {}).map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-5">
                  <select
                    value={conduitSize}
                    onChange={(e) => setConduitSize(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none shadow-sm"
                  >
                    {availableConduitSizes.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Conductors Label header */}
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Conductors
                </span>
              </div>

              {/* Conductor Rows container */}
              <div className="space-y-4 mb-6">
                {rows.map((row, index) => {
                  const availableSizes = Object.keys(WIRE_DATA[activeTab]?.[row.wireType] || {});
                  
                  return (
                    <div
                      key={row.id}
                      className="relative flex gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      {/* Left Number Index Badging */}
                      <div className="flex items-center justify-center w-7 h-7 rounded bg-slate-600 text-white font-bold text-sm flex-shrink-0">
                        {index + 1}
                      </div>

                      {/* Input fields stack */}
                      <div className="flex-1 grid gap-3 sm:grid-cols-12">
                        {/* Wire Type dropdown */}
                        <div className="sm:col-span-12">
                          <select
                            value={row.wireType}
                            onChange={(e) => handleRowChange(row.id, "wireType", e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none shadow-sm"
                          >
                            {Object.keys(WIRE_DATA[activeTab] || {}).concat("User - Defined").map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Size Selection */}
                        <div className={row.wireType === "User - Defined" ? "sm:col-span-4" : "sm:col-span-7"}>
                          {row.wireType !== "User - Defined" ? (
                            <select
                              value={row.size}
                              onChange={(e) => handleRowChange(row.id, "size", e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none shadow-sm"
                            >
                              {availableSizes.map((sz) => (
                                <option key={sz} value={sz}>
                                  {sz}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="number"
                              step="0.001"
                              value={row.customDiameter}
                              onChange={(e) => handleRowChange(row.id, "customDiameter", e.target.value)}
                              placeholder="Diameter (in)"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none shadow-sm"
                            />
                          )}
                        </div>

                        {/* No. of wires input */}
                        <div className={row.wireType === "User - Defined" ? "sm:col-span-8" : "sm:col-span-5"}>
                          <input
                            type="number"
                            min="1"
                            value={row.count}
                            onChange={(e) => handleRowChange(row.id, "count", e.target.value)}
                            placeholder="No. of wires"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none shadow-sm"
                          />
                        </div>

                        {/* Diameter display details */}
                        <div className="sm:col-span-12 text-xs text-slate-500 font-medium mt-1">
                          {row.wireType !== "User - Defined" ? (
                            <span>
                              Diameter:{" "}
                              <strong className="text-slate-700">
                                {WIRE_DATA[activeTab]?.[row.wireType]?.[row.size]?.diameter ?? "-"} in
                              </strong>
                              {" | "}
                              Area:{" "}
                              <strong className="text-slate-700">
                                {WIRE_DATA[activeTab]?.[row.wireType]?.[row.size]?.area ?? "-"} in²
                              </strong>
                            </span>
                          ) : (
                            <span>
                              User Defined Area:{" "}
                              <strong className="text-slate-700">
                                {row.customDiameter
                                  ? (Math.PI * Math.pow(parseFloat(row.customDiameter) / 2, 2)).toFixed(4)
                                  : "-"} in²
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Row controls: Calculate & Add/Remove Row Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  onClick={calculateFill}
                  className="rounded-lg bg-[#8C6D58] hover:bg-[#7D5F4A] px-6 py-2.5 text-sm font-bold text-white shadow transition duration-150"
                >
                  Calculate
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={handleAddRow}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-bold text-slate-600 hover:bg-slate-50 transition duration-100 shadow-sm"
                    title="Add conductor row"
                  >
                    +
                  </button>
                  <button
                    onClick={handleRemoveRow}
                    disabled={rows.length <= 1}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition duration-100 shadow-sm"
                    title="Remove last row"
                  >
                    −
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Results Section (Right Side) */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col items-center">
            {calculationResult ? (
              <>
                {/* Circular Fill Gauge */}
                <div className="relative mb-6 flex items-center justify-center w-56 h-56">
                  {/* Outer tracking ring */}
                  <svg className="w-full h-full transform -rotate-90">
                     <circle
                       cx="112"
                       cy="112"
                       r="90"
                       className="stroke-slate-100"
                       strokeWidth="12"
                       fill="transparent"
                     />
                    <circle
                      cx="112"
                      cy="112"
                      r="90"
                      className={`transition-all duration-500 ${
                        calculationResult.fillPercent > calculationResult.maxAllowedPercent
                          ? "stroke-red-500"
                          : calculationResult.fillPercent >= calculationResult.maxAllowedPercent - 5
                          ? "stroke-amber-500"
                          : "stroke-emerald-500"
                      }`}
                      strokeWidth="12"
                      fill="transparent"
                      strokeDasharray={2 * Math.PI * 90}
                      strokeDashoffset={
                        2 * Math.PI * 90 * (1 - Math.min(calculationResult.fillPercent, 100) / 100)
                      }
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* Inner text values */}
                  <div className="absolute flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-bold tracking-wide uppercase text-slate-400">
                      Fill
                    </span>
                    <span className="text-3xl font-extrabold text-slate-800 mt-1">
                      {calculationResult.fillPercent.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Compliance Statement */}
                <div
                  className={`w-full text-center py-2 px-4 rounded-lg font-bold text-sm mb-6 ${
                    calculationResult.compliant
                      ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                      : "bg-red-50 border border-red-200 text-red-800"
                  }`}
                >
                  {calculationResult.compliant
                    ? "✓ Compliant with Conduit Fill Limits"
                    : "✗ Exceeds Maximum Allowable Fill"}
                </div>

                {/* Statistics Table List */}
                <div className="w-full space-y-3.5 text-sm border-t border-slate-100 pt-5">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Conduit Inner Area</span>
                    <span className="font-semibold text-slate-700">
                      {calculationResult.conduitArea.toFixed(4)} in²
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Total Wire Area</span>
                    <span className="font-semibold text-slate-700">
                      {calculationResult.totalWireArea.toFixed(4)} in²
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Max Allowed Fill Limit</span>
                    <span className="font-semibold text-slate-700">
                      {calculationResult.maxAllowedPercent}% (
                      {calculationResult.maxAllowedArea.toFixed(4)} in²)
                    </span>
                  </div>

                  {calculationResult.jamStatus !== "none" && (
                    <div className="flex justify-between border-t border-slate-100 pt-3.5 mt-2">
                      <span className="text-slate-500 font-medium flex items-center gap-1.5">
                        Jam Ratio
                        <button
                          onClick={() =>
                            alert(
                              "Jamming is the wedging of 3+ cables when pulled into conduit bends. A Jam Ratio between 2.8 and 3.2 is considered highly critical for wedging risks."
                            )
                          }
                          className="w-4 h-4 rounded-full bg-slate-200 text-xs font-bold text-slate-500 flex items-center justify-center hover:bg-slate-300"
                          title="What is Jam Ratio?"
                        >
                          ?
                        </button>
                      </span>
                      <span
                        className={`font-semibold ${
                          calculationResult.jamStatus === "critical"
                            ? "text-red-600"
                            : calculationResult.jamStatus === "warning"
                            ? "text-amber-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {calculationResult.jamRatio.toFixed(2)} (
                        {calculationResult.jamStatus === "critical"
                          ? "Critical Wedge Risk"
                          : calculationResult.jamStatus === "warning"
                          ? "Moderate Risk"
                          : "Safe / Low Risk"}
                        )
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400 py-12">
                <svg
                  className="w-16 h-16 stroke-current stroke-1 mb-4"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 16v-4M12 8h.01" />
                </svg>
                <p className="text-sm font-medium">Enter conductors and click Calculate</p>
              </div>
            )}
          </div>
        </div>

        {/* Uploaded Project Conduit Fill Review */}
        {activeProjectId && (
          <div className="mt-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-2 flex items-center gap-2 flex-wrap">
              <span>📂 Active Project Conduit Fill Review</span>
              <span className="text-xs font-semibold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 uppercase tracking-wider">
                NEC & UTILITY Standards
              </span>
              <span className="text-xs font-mono font-medium rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                Project: {activeProjectId}
              </span>
            </h2>
            <p className="text-sm text-slate-500 mb-6">
              Below are the parsed conduits from your uploaded XML file. Calculations for both **NEC** and **UTILITY** standards are displayed side-by-side.
            </p>

            {/* Assumptions and Defaults Card */}
            <div className="mb-6 rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2">
              <h3 className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">Calculation Assumptions & Defaults</h3>
              <ul className="list-disc pl-4 space-y-1">
                <li><strong>Wire Insulation</strong>: Defaults to <strong>Copper THHN</strong> unless the subject contains `XHHW` or `RHH-USE`.</li>
                <li><strong>Wire Material</strong>: Defaults to <strong>Copper</strong> unless the subject contains `AL` or `ALUMINUM`.</li>
                <li><strong>Unlabeled Grounds</strong>: If the green ground wire has no size labeled, its size is derived using <strong>NEC Table 250.122</strong> based on the largest phase wire in that conduit.</li>
                <li><strong>Conduit Type</strong>: `PVC` defaults to <strong>PVC Sch 40 & HDPE</strong>.</li>
              </ul>
            </div>

            {loadingProject ? (
              <div className="text-center py-8 text-slate-500 text-sm">
                Loading project packages...
              </div>
            ) : conduitFills.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-sm border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
                No conduit packages found in this project.
              </div>
            ) : (
              <div className="space-y-6">
                {/* SECTION 1: Overloaded Conduits Accordion */}
                <div className="border border-red-200 rounded-xl bg-white shadow-sm overflow-hidden">
                  <button
                    onClick={() => setOpenFailedConduits(!openFailedConduits)}
                    className="w-full flex items-center justify-between p-5 hover:bg-slate-50 transition duration-150 text-left focus:outline-none"
                  >
                    <div>
                      <h3 className="text-lg font-bold text-red-900 flex items-center gap-2">
                        <span>⚠️ Overloaded Conduits / Needs Review</span>
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                          {conduitFills.filter((item: any) => !item.necCompliant || (item.utilityConduitArea > 0 && !item.utilityCompliant)).length}
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Conduits that exceed maximum allowed fill area limits (40% for NEC, 60% for Utility).
                      </p>
                    </div>
                    <span className="text-slate-400 text-lg">
                      {openFailedConduits ? "▲" : "▼"}
                    </span>
                  </button>

                  {openFailedConduits && (
                    <div className="p-5 border-t border-slate-100 bg-slate-50/20">
                      {conduitFills.filter((item: any) => !item.necCompliant || (item.utilityConduitArea > 0 && !item.utilityCompliant)).length === 0 ? (
                        <div className="py-8 text-center text-sm font-medium text-emerald-600 bg-emerald-50/50 rounded-lg border border-emerald-100">
                          🎉 Excellent! No overloaded conduits found in this project.
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                          <table className="w-full border-collapse text-left text-sm">
                            <thead>
                              <tr className="border-b bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                                <th className="p-3">Package / ITEM-ID</th>
                                <th className="p-3">Conduit</th>
                                <th className="p-3">Conductors Summary</th>
                                <th className="p-3 text-center">Wires</th>
                                <th className="p-3 text-right">NEC Fill %</th>
                                <th className="p-3 text-center">NEC Status</th>
                                <th className="p-3 text-right">Utility Fill %</th>
                                <th className="p-3 text-center">Utility Status</th>
                                <th className="p-3 text-center">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {conduitFills
                                .filter((item: any) => !item.necCompliant || (item.utilityConduitArea > 0 && !item.utilityCompliant))
                                .map((item: any) => (
                                  <tr key={item.packageKey} className="border-b hover:bg-slate-50/50 transition">
                                    <td className="p-3 font-semibold text-slate-700">{item.packageKey}</td>
                                    <td className="p-3 font-medium text-slate-600">{item.conduitDisplay}</td>
                                    <td className="p-3 text-slate-500 max-w-xs truncate" title={item.conductorsDisplay}>
                                      {item.conductorsDisplay}
                                    </td>
                                    <td className="p-3 text-center text-slate-600 font-medium">{item.totalWireCount}</td>
                                    <td className="p-3 text-right font-mono font-semibold text-slate-700">
                                      {item.necFillPercent.toFixed(1)}% / {item.necMaxAllowedPercent}%
                                    </td>
                                    <td className="p-3 text-center">
                                      <span
                                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                          item.necCompliant
                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                            : "bg-red-50 text-red-700 border border-red-200"
                                        }`}
                                      >
                                        {item.necCompliant ? "Pass" : "Fail"}
                                      </span>
                                    </td>
                                    <td className="p-3 text-right font-mono font-semibold text-slate-700">
                                      {item.utilityConduitArea > 0 ? (
                                        `${item.utilityFillPercent.toFixed(1)}% / ${item.utilityMaxAllowedPercent}%`
                                      ) : (
                                        <span className="text-slate-400 font-normal">N/A</span>
                                      )}
                                    </td>
                                    <td className="p-3 text-center">
                                      {item.utilityConduitArea > 0 ? (
                                        <span
                                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                            item.utilityCompliant
                                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                              : "bg-red-50 text-red-700 border border-red-200"
                                          }`}
                                        >
                                          {item.utilityCompliant ? "Pass" : "Fail"}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 text-xs">—</span>
                                      )}
                                    </td>
                                    <td className="p-3 text-center">
                                      <button
                                        onClick={() => handleLoadPackage(item)}
                                        className="rounded bg-[#8C6D58] hover:bg-[#7D5F4A] text-white px-3 py-1.5 text-xs font-bold shadow-sm transition"
                                      >
                                        Load
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* SECTION 2: Passed / Compliant Conduits Accordion */}
                <div className="border border-green-200 rounded-xl bg-white shadow-sm overflow-hidden">
                  <button
                    onClick={() => setOpenPassedConduits(!openPassedConduits)}
                    className="w-full flex items-center justify-between p-5 hover:bg-slate-50 transition duration-150 text-left focus:outline-none"
                  >
                    <div>
                      <h3 className="text-lg font-bold text-green-900 flex items-center gap-2">
                        <span>✅ Compliant Conduits</span>
                        <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-800">
                          {conduitFills.filter((item: any) => item.necCompliant && (item.utilityConduitArea === 0 || item.utilityCompliant)).length}
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Conduits that are valid and compliant under both standards.
                      </p>
                    </div>
                    <span className="text-slate-400 text-lg">
                      {openPassedConduits ? "▲" : "▼"}
                    </span>
                  </button>

                  {openPassedConduits && (
                    <div className="p-5 border-t border-slate-100 bg-slate-50/20">
                      {conduitFills.filter((item: any) => item.necCompliant && (item.utilityConduitArea === 0 || item.utilityCompliant)).length === 0 ? (
                        <div className="py-8 text-center text-sm font-medium text-slate-400">
                          No compliant conduits found in this project.
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                          <table className="w-full border-collapse text-left text-sm">
                            <thead>
                              <tr className="border-b bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                                <th className="p-3">Package / ITEM-ID</th>
                                <th className="p-3">Conduit</th>
                                <th className="p-3">Conductors Summary</th>
                                <th className="p-3 text-center">Wires</th>
                                <th className="p-3 text-right">NEC Fill %</th>
                                <th className="p-3 text-center">NEC Status</th>
                                <th className="p-3 text-right">Utility Fill %</th>
                                <th className="p-3 text-center">Utility Status</th>
                                <th className="p-3 text-center">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {conduitFills
                                .filter((item: any) => item.necCompliant && (item.utilityConduitArea === 0 || item.utilityCompliant))
                                .map((item: any) => (
                                  <tr key={item.packageKey} className="border-b hover:bg-slate-50/50 transition">
                                    <td className="p-3 font-semibold text-slate-700">{item.packageKey}</td>
                                    <td className="p-3 font-medium text-slate-600">{item.conduitDisplay}</td>
                                    <td className="p-3 text-slate-500 max-w-xs truncate" title={item.conductorsDisplay}>
                                      {item.conductorsDisplay}
                                    </td>
                                    <td className="p-3 text-center text-slate-600 font-medium">{item.totalWireCount}</td>
                                    <td className="p-3 text-right font-mono font-semibold text-slate-700">
                                      {item.necFillPercent.toFixed(1)}% / {item.necMaxAllowedPercent}%
                                    </td>
                                    <td className="p-3 text-center">
                                      <span
                                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                          item.necCompliant
                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                            : "bg-red-50 text-red-700 border border-red-200"
                                        }`}
                                      >
                                        {item.necCompliant ? "Pass" : "Fail"}
                                      </span>
                                    </td>
                                    <td className="p-3 text-right font-mono font-semibold text-slate-700">
                                      {item.utilityConduitArea > 0 ? (
                                        `${item.utilityFillPercent.toFixed(1)}% / ${item.utilityMaxAllowedPercent}%`
                                      ) : (
                                        <span className="text-slate-400 font-normal">N/A</span>
                                      )}
                                    </td>
                                    <td className="p-3 text-center">
                                      {item.utilityConduitArea > 0 ? (
                                        <span
                                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                            item.utilityCompliant
                                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                              : "bg-red-50 text-red-700 border border-red-200"
                                          }`}
                                        >
                                          {item.utilityCompliant ? "Pass" : "Fail"}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 text-xs">—</span>
                                      )}
                                    </td>
                                    <td className="p-3 text-center">
                                      <button
                                        onClick={() => handleLoadPackage(item)}
                                        className="rounded bg-[#8C6D58] hover:bg-[#7D5F4A] text-white px-3 py-1.5 text-xs font-bold shadow-sm transition"
                                      >
                                        Load
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
