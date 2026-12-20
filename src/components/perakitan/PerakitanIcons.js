/**
 * PerakitanIcons - Koleksi ikon Custom SVG Berwarna (Modern Solid-Gradient)
 * bergaya standar IPOS 5.0 untuk Ribbon Toolbar Tab Perakitan (34px–36px).
 */
(function (global) {
    'use strict';

    const ICONS = {
        // 1. Daftar Perakitan: Clipboard hijau muda-teal berbingkai oranye lembut, kertas krem miring,
        // klip perak metalik, 4 baris checklist (2 centang hijau, 1 kuning/oranye, 1 kosong),
        // 3 gear (hijau, oranye, perak), 1 sekrup perak, dan 1 kunci pas metalik perak di kanan bawah.
        daftar_perakitan: `
            <svg class="ipos5-flat-svg ipos5-flat-perakitan" width="36" height="36" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                    <linearGradient id="pkt-dp-board" x1="10" y1="8" x2="34" y2="38" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#86EFAC"/>
                        <stop offset="55%" stop-color="#34D399"/>
                        <stop offset="100%" stop-color="#15803D"/>
                    </linearGradient>
                    <linearGradient id="pkt-dp-rim" x1="20" y1="9" x2="36" y2="34" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FDBA74"/>
                        <stop offset="60%" stop-color="#FB923C"/>
                        <stop offset="100%" stop-color="#EA580C"/>
                    </linearGradient>
                    <linearGradient id="pkt-dp-paper" x1="13" y1="12" x2="32" y2="36" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FFFFFF"/>
                        <stop offset="70%" stop-color="#FEFCE8"/>
                        <stop offset="100%" stop-color="#FDE68A"/>
                    </linearGradient>
                    <linearGradient id="pkt-dp-metal" x1="16" y1="5" x2="28" y2="14" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#F8FAFC"/>
                        <stop offset="48%" stop-color="#CBD5E1"/>
                        <stop offset="100%" stop-color="#64748B"/>
                    </linearGradient>
                    <linearGradient id="pkt-dp-gear-g" x1="30" y1="10" x2="42" y2="22" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#86EFAC"/>
                        <stop offset="100%" stop-color="#16A34A"/>
                    </linearGradient>
                    <linearGradient id="pkt-dp-gear-o" x1="4" y1="22" x2="14" y2="31" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FDE047"/>
                        <stop offset="100%" stop-color="#EA580C"/>
                    </linearGradient>
                    <linearGradient id="pkt-dp-gear-s" x1="5" y1="29" x2="18" y2="41" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#E2E8F0"/>
                        <stop offset="55%" stop-color="#94A3B8"/>
                        <stop offset="100%" stop-color="#475569"/>
                    </linearGradient>
                    <linearGradient id="pkt-dp-wrench" x1="27" y1="39" x2="42" y2="25" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#94A3B8"/>
                        <stop offset="40%" stop-color="#E2E8F0"/>
                        <stop offset="68%" stop-color="#BBF7D0"/>
                        <stop offset="100%" stop-color="#64748B"/>
                    </linearGradient>
                </defs>

                <!-- Roda gigi hijau kanan atas (di belakang papan) -->
                <g transform="translate(36.2,16.5)">
                    <path d="M0 -6.6L1.3 -6.4L1.7 -4.9L3 -4.4L4.2 -5.3L5.2 -4.3L4.4 -3L4.9 -1.7L6.4 -1.3L6.6 0L6.4 1.3L4.9 1.7L4.4 3L5.2 4.3L4.2 5.3L3 4.4L1.7 4.9L1.3 6.4L0 6.6L-1.3 6.4L-1.7 4.9L-3 4.4L-4.2 5.3L-5.2 4.3L-4.4 3L-4.9 1.7L-6.4 1.3L-6.6 0L-6.4 -1.3L-4.9 -1.7L-4.4 -3L-5.2 -4.3L-4.2 -5.3L-3 -4.4L-1.7 -4.9L-1.3 -6.4Z" fill="url(#pkt-dp-gear-g)" stroke="#14532D" stroke-width="0.6"/>
                    <circle cx="0" cy="0" r="2.3" fill="#1B5E20" stroke="#86EFAC" stroke-width="0.7"/>
                </g>

                <!-- Roda gigi oranye kecil kiri tengah -->
                <g transform="translate(8.4,26.4)">
                    <path d="M0 -4.2L0.9 -4.1L1.2 -3.1L2.1 -2.7L2.9 -3.3L3.6 -2.6L3 -1.8L3.4 -0.9L4.2 -0.6L4.2 0.6L3.4 0.9L3 1.8L3.6 2.6L2.9 3.3L2.1 2.7L1.2 3.1L0.9 4.1L0 4.2L-0.9 4.1L-1.2 3.1L-2.1 2.7L-2.9 3.3L-3.6 2.6L-3 1.8L-3.4 0.9L-4.2 0.6L-4.2 -0.6L-3.4 -0.9L-3 -1.8L-3.6 -2.6L-2.9 -3.3L-2.1 -2.7L-1.2 -3.1L-0.9 -4.1Z" fill="url(#pkt-dp-gear-o)" stroke="#9A3412" stroke-width="0.5"/>
                    <circle cx="0" cy="0" r="1.45" fill="#1B5E20"/>
                </g>

                <!-- Roda gigi abu-abu perak kiri bawah -->
                <g transform="translate(11.6,35.6)">
                    <path d="M0 -6L1.2 -5.8L1.6 -4.4L2.8 -3.9L3.9 -4.7L4.8 -3.8L4 -2.7L4.5 -1.5L5.9 -1.1L6 0L5.9 1.1L4.5 1.5L4 2.7L4.8 3.8L3.9 4.7L2.8 3.9L1.6 4.4L1.2 5.8L0 6L-1.2 5.8L-1.6 4.4L-2.8 3.9L-3.9 4.7L-4.8 3.8L-4 2.7L-4.5 1.5L-5.9 1.1L-6 0L-5.9 -1.1L-4.5 -1.5L-4 -2.7L-4.8 -3.8L-3.9 -4.7L-2.8 -3.9L-1.6 -4.4L-1.2 -5.8Z" fill="url(#pkt-dp-gear-s)" stroke="#334155" stroke-width="0.6"/>
                    <circle cx="0" cy="0" r="2.1" fill="#1B5E20" stroke="#CBD5E1" stroke-width="0.65"/>
                </g>

                <!-- Papan Clipboard miring ke kiri -->
                <g transform="rotate(-8 23 24)">
                    <!-- Bingkai samping oranye lembut -->
                    <rect x="11.8" y="8.2" width="23.4" height="30.6" rx="3.4" fill="url(#pkt-dp-rim)"/>
                    <!-- Alas utama hijau muda-teal -->
                    <rect x="10.2" y="8.8" width="23.6" height="30.2" rx="3.2" fill="url(#pkt-dp-board)" stroke="#14532D" stroke-width="0.7"/>
                    <!-- Lembar kertas putih/krem -->
                    <rect x="12.9" y="12.2" width="18.8" height="23.8" rx="1.6" fill="url(#pkt-dp-paper)" stroke="#CBD5E1" stroke-width="0.65"/>
                    <!-- Efek sudut kertas terangkat di bawah -->
                    <path d="M12.9 33.8C18.5 34.4 25.5 33.6 31.7 32.3V35.2C31.7 36 31.1 36.6 30.3 36.6H14.5C13.6 36.6 12.9 35.9 12.9 35V33.8Z" fill="#FEF3C7" opacity="0.75"/>

                    <!-- Klip penjepit perak metalik atas -->
                    <rect x="19.1" y="4.5" width="5.8" height="5.4" rx="2.7" fill="url(#pkt-dp-metal)" stroke="#475569" stroke-width="0.65"/>
                    <circle cx="22" cy="7.1" r="1.2" fill="#1B5E20" stroke="#64748B" stroke-width="0.5"/>
                    <rect x="16.4" y="7.8" width="11.2" height="5.2" rx="1.5" fill="url(#pkt-dp-metal)" stroke="#475569" stroke-width="0.65"/>
                    <rect x="17.8" y="8.8" width="8.4" height="1.2" rx="0.6" fill="#FFFFFF" opacity="0.75"/>

                    <!-- Row 1: Centang hijau -->
                    <rect x="15.3" y="16" width="3.7" height="3.7" rx="0.7" fill="#FFFFFF" stroke="#64748B" stroke-width="0.75"/>
                    <path d="M16 17.8L17.1 19L19.4 15.8" stroke="#16A34A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    <rect x="20.6" y="16.8" width="8.6" height="1.35" rx="0.65" fill="#94A3B8"/>
                    <rect x="20.6" y="18.7" width="5.6" height="0.9" rx="0.45" fill="#CBD5E1"/>

                    <!-- Row 2: Centang hijau -->
                    <rect x="15.3" y="21.1" width="3.7" height="3.7" rx="0.7" fill="#FFFFFF" stroke="#64748B" stroke-width="0.75"/>
                    <path d="M16 22.9L17.1 24.1L19.4 20.9" stroke="#16A34A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    <rect x="20.6" y="21.9" width="8.2" height="1.35" rx="0.65" fill="#94A3B8"/>
                    <rect x="20.6" y="23.8" width="4.8" height="0.9" rx="0.45" fill="#CBD5E1"/>

                    <!-- Row 3: Centang kuning/oranye -->
                    <rect x="15.3" y="26.2" width="3.7" height="3.7" rx="0.7" fill="#FFFFFF" stroke="#64748B" stroke-width="0.75"/>
                    <path d="M16 28L17.1 29.2L19.4 26" stroke="#F59E0B" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    <rect x="20.6" y="27" width="7.8" height="1.35" rx="0.65" fill="#94A3B8"/>
                    <rect x="20.6" y="28.9" width="5.2" height="0.9" rx="0.45" fill="#CBD5E1"/>

                    <!-- Row 4: Kotak kosong -->
                    <rect x="15.3" y="31.3" width="3.7" height="3.7" rx="0.7" fill="#FFFFFF" stroke="#64748B" stroke-width="0.75"/>
                    <rect x="20.6" y="32.2" width="6.9" height="1.35" rx="0.65" fill="#94A3B8"/>
                </g>

                <!-- Baut / sekrup kecil perak di kanan atas -->
                <g transform="translate(40.2,23.5) rotate(32)">
                    <rect x="-1.4" y="-3.2" width="2.8" height="7" rx="0.6" fill="#CBD5E1" stroke="#475569" stroke-width="0.55"/>
                    <line x1="-1.4" y1="-1.6" x2="1.4" y2="-1" stroke="#475569" stroke-width="0.55"/>
                    <line x1="-1.4" y1="0.2" x2="1.4" y2="0.8" stroke="#475569" stroke-width="0.55"/>
                    <line x1="-1.4" y1="2" x2="1.4" y2="2.6" stroke="#475569" stroke-width="0.55"/>
                    <rect x="-2.7" y="-4.6" width="5.4" height="2" rx="0.6" fill="#F1F5F9" stroke="#475569" stroke-width="0.55"/>
                </g>

                <!-- Kunci pas (wrench) metalik perak di pojok kanan bawah -->
                <g transform="translate(34.6,34.4) rotate(42)">
                    <path d="M-2 -6.2V6.8C-3.2 7.4 -4 8.5 -4 9.9C-4 11.8 -2.2 13.4 0 13.4C2.2 13.4 4 11.8 4 9.9C4 8.5 3.2 7.4 2 6.8V-6.2C3.5 -6.9 4.5 -8.5 4.5 -10.3C4.5 -12.1 3.4 -13.6 1.8 -14.2V-10.3H-1.8V-14.2C-3.4 -13.6 -4.5 -12.1 -4.5 -10.3C-4.5 -8.5 -3.5 -6.9 -2 -6.2Z" fill="url(#pkt-dp-wrench)" stroke="#334155" stroke-width="0.85" stroke-linejoin="round"/>
                    <circle cx="0" cy="9.9" r="1.65" fill="#1B5E20" stroke="#475569" stroke-width="0.65"/>
                    <line x1="-0.3" y1="-4.5" x2="-0.3" y2="5.4" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" opacity="0.75"/>
                </g>
            </svg>`,

        // 2. Perakitan Voucher Baru: Tumpukan kupon miring (biru-teal & kuning di belakang,
        // oranye-koral hangat #FB923C -> #F97316 di depan dengan lekukan kiri), ikon WiFi putih,
        // sobekan barcode vertikal di kanan, 2 gear (oranye & perak) kiri atas, sparkles emas,
        // dan tanda plus (+) besar kuning-oranye glowing di kanan bawah.
        voucher_baru: `
            <svg class="ipos5-flat-svg ipos5-flat-perakitan" width="36" height="36" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                    <linearGradient id="pkt-vb-front" x1="8" y1="16" x2="36" y2="33" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FDBA74"/>
                        <stop offset="45%" stop-color="#FB923C"/>
                        <stop offset="100%" stop-color="#F43F5E"/>
                    </linearGradient>
                    <linearGradient id="pkt-vb-stub" x1="30" y1="14" x2="43" y2="28" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FFFBEB"/>
                        <stop offset="100%" stop-color="#FDE68A"/>
                    </linearGradient>
                    <linearGradient id="pkt-vb-teal" x1="6" y1="18" x2="30" y2="38" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#5EEAD4"/>
                        <stop offset="100%" stop-color="#0F766E"/>
                    </linearGradient>
                    <linearGradient id="pkt-vb-yellow" x1="19" y1="8" x2="37" y2="22" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FEF08A"/>
                        <stop offset="100%" stop-color="#F59E0B"/>
                    </linearGradient>
                    <linearGradient id="pkt-vb-plus" x1="29" y1="27" x2="43" y2="41" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FEF9C3"/>
                        <stop offset="48%" stop-color="#FACC15"/>
                        <stop offset="100%" stop-color="#EA580C"/>
                    </linearGradient>
                    <radialGradient id="pkt-vb-glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="#FDE047" stop-opacity="0.72"/>
                        <stop offset="60%" stop-color="#F97316" stop-opacity="0.28"/>
                        <stop offset="100%" stop-color="#F97316" stop-opacity="0"/>
                    </radialGradient>
                </defs>

                <!-- Glow hangat di balik voucher & plus -->
                <circle cx="25" cy="24" r="18" fill="url(#pkt-vb-glow)"/>
                <circle cx="36" cy="34.5" r="10.5" fill="url(#pkt-vb-glow)"/>

                <!-- Gear oranye kecil kiri atas -->
                <g transform="translate(10.5,11.6)">
                    <path d="M0 -4.8L1 -4.6L1.3 -3.5L2.3 -3.1L3.2 -3.8L4 -3L3.3 -2L3.7 -1L4.7 -0.7L4.7 0.7L3.7 1L3.3 2L4 3L3.2 3.8L2.3 3.1L1.3 3.5L1 4.6L0 4.8L-1 4.6L-1.3 3.5L-2.3 3.1L-3.2 3.8L-4 3L-3.3 2L-3.7 1L-4.7 0.7L-4.7 -0.7L-3.7 -1L-3.3 -2L-4 -3L-3.2 -3.8L-2.3 -3.1L-1.3 -3.5L-1 -4.6Z" fill="#FB923C" stroke="#9A3412" stroke-width="0.5"/>
                    <circle cx="0" cy="0" r="1.7" fill="#1B5E20" stroke="#FDBA74" stroke-width="0.55"/>
                </g>

                <!-- Gear perak kecil di sampingnya -->
                <g transform="translate(18.6,8.8)">
                    <path d="M0 -3.2L0.7 -3.1L0.9 -2.3L1.6 -2L2.2 -2.5L2.7 -1.9L2.2 -1.3L2.5 -0.6L3.2 -0.4L3.2 0.4L2.5 0.6L2.2 1.3L2.7 1.9L2.2 2.5L1.6 2L0.9 2.3L0.7 3.1L0 3.2L-0.7 3.1L-0.9 2.3L-1.6 2L-2.2 2.5L-2.7 1.9L-2.2 1.3L-2.5 0.6L-3.2 0.4L-3.2 -0.4L-2.5 -0.6L-2.2 -1.3L-2.7 -1.9L-2.2 -2.5L-1.6 -2L-0.9 -2.3L-0.7 -3.1Z" fill="#CBD5E1" stroke="#475569" stroke-width="0.45"/>
                    <circle cx="0" cy="0" r="1.15" fill="#1B5E20"/>
                </g>

                <!-- Tiket belakang kuning-emas miring ke kanan atas -->
                <g transform="rotate(34 29 14)">
                    <rect x="20.5" y="7" width="16" height="10.5" rx="1.8" fill="url(#pkt-vb-yellow)" stroke="#B45309" stroke-width="0.6"/>
                    <rect x="24" y="9" width="1" height="6.5" fill="#78350F" opacity="0.7"/>
                    <rect x="26" y="9" width="0.7" height="6.5" fill="#78350F" opacity="0.7"/>
                    <rect x="27.6" y="9" width="1.2" height="6.5" fill="#78350F" opacity="0.7"/>
                    <rect x="29.8" y="9" width="0.7" height="6.5" fill="#78350F" opacity="0.7"/>
                    <rect x="31.3" y="9" width="1.3" height="6.5" fill="#78350F" opacity="0.7"/>
                </g>

                <!-- Tiket belakang oranye miring di bawah -->
                <g transform="rotate(24 22 31)">
                    <rect x="7.5" y="24" width="27" height="13.5" rx="2.2" fill="#EA580C" stroke="#9A3412" stroke-width="0.6"/>
                </g>

                <!-- Tiket belakang biru-teal -->
                <g transform="rotate(-26 20 27)">
                    <rect x="5.5" y="19.5" width="28" height="13.5" rx="2.2" fill="url(#pkt-vb-teal)" stroke="#115E59" stroke-width="0.6"/>
                </g>

                <!-- Tiket depan utama oranye-koral gradasi + potongan sobekan barcode -->
                <g transform="rotate(-14 23 24)">
                    <!-- Badan kiri kupon dengan lekukan setengah lingkaran kiri -->
                    <path d="M8.5 16H30.5V32.5H8.5C7.1 32.5 6 31.4 6 30V26.7C7.5 26.7 8.7 25.6 8.7 24.25C8.7 22.9 7.5 21.8 6 21.8V18.5C6 17.1 7.1 16 8.5 16Z" fill="url(#pkt-vb-front)" stroke="#FFF7ED" stroke-width="0.75"/>
                    <!-- Sobekan kanan (stub barcode putih-krem) -->
                    <path d="M30.5 16H39.8C41.2 16 42.3 17.1 42.3 18.5V21.8C40.8 21.8 39.6 22.9 39.6 24.25C39.6 25.6 40.8 26.7 42.3 26.7V30C42.3 31.4 41.2 32.5 39.8 32.5H30.5V16Z" fill="url(#pkt-vb-stub)" stroke="#FED7AA" stroke-width="0.7"/>
                    <!-- Garis perforasi sobekan -->
                    <line x1="30.5" y1="16.8" x2="30.5" y2="31.7" stroke="#9A3412" stroke-width="0.9" stroke-dasharray="1.5 1.7"/>

                    <!-- Ikon sinyal WiFi putih/krem di tengah kupon depan -->
                    <path d="M12.2 21.8C15.5 18.8 21.5 18.8 24.8 21.8" stroke="#FFFBEB" stroke-width="1.95" stroke-linecap="round"/>
                    <path d="M14.3 24.1C16.5 22.1 20.5 22.1 22.7 24.1" stroke="#FFFBEB" stroke-width="1.95" stroke-linecap="round"/>
                    <path d="M16.3 26.3C17.4 25.3 19.6 25.3 20.7 26.3" stroke="#FFFBEB" stroke-width="1.95" stroke-linecap="round"/>
                    <circle cx="18.5" cy="28.3" r="1.35" fill="#FFFBEB"/>

                    <!-- Garis barcode vertikal pada sobekan kanan -->
                    <g fill="#451A03" opacity="0.88">
                        <rect x="32.4" y="18.6" width="1.15" height="11.2"/>
                        <rect x="34.1" y="18.6" width="0.65" height="11.2"/>
                        <rect x="35.3" y="18.6" width="1.35" height="11.2"/>
                        <rect x="37.2" y="18.6" width="0.6" height="11.2"/>
                        <rect x="38.3" y="18.6" width="0.9" height="11.2"/>
                    </g>
                </g>

                <!-- Sparkles bintang emas -->
                <path d="M37.5 6.8L38.3 9L40.5 9.8L38.3 10.6L37.5 12.8L36.7 10.6L34.5 9.8L36.7 9Z" fill="#FEF08A"/>
                <path d="M42.8 11.5L43.3 12.8L44.6 13.3L43.3 13.8L42.8 15.1L42.3 13.8L41 13.3L42.3 12.8Z" fill="#FDE047"/>
                <path d="M23 39.2L23.6 40.9L25.3 41.5L23.6 42.1L23 43.8L22.4 42.1L20.7 41.5L22.4 40.9Z" fill="#FDE047"/>

                <!-- Badge tanda plus (+) besar gradasi kuning-oranye glowing -->
                <path d="M34 27.6H38V32.5H42.9V36.5H38V41.4H34V36.5H29.1V32.5H34V27.6Z" fill="url(#pkt-vb-plus)" stroke="#FFFBEB" stroke-width="0.95" stroke-linejoin="round"/>
            </svg>`,

        // 3. Perakitan Perdana Baru: Kartu SIM vertikal biru cerah (#38BDF8 -> #0284C7 -> #1D4ED8),
        // potongan sudut kanan atas, antena emas dalam kartu, sinyal biru muda di luar kanan atas,
        // chip emas (#FACC15 / #EAB308) dengan garis sirkuit, 3 gear perak, sparkles biru muda,
        // dan tanda plus (+) besar gradasi biru langit glowing di kanan bawah.
        perdana_baru: `
            <svg class="ipos5-flat-svg ipos5-flat-perakitan" width="36" height="36" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                    <linearGradient id="pkt-pb-sim" x1="12" y1="8" x2="34" y2="41" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#38BDF8"/>
                        <stop offset="52%" stop-color="#0284C7"/>
                        <stop offset="100%" stop-color="#1D4ED8"/>
                    </linearGradient>
                    <linearGradient id="pkt-pb-chip" x1="17" y1="22" x2="30" y2="36" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#FEF08A"/>
                        <stop offset="48%" stop-color="#FACC15"/>
                        <stop offset="100%" stop-color="#CA8A04"/>
                    </linearGradient>
                    <linearGradient id="pkt-pb-gear" x1="6" y1="16" x2="17" y2="39" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#F1F5F9"/>
                        <stop offset="55%" stop-color="#94A3B8"/>
                        <stop offset="100%" stop-color="#475569"/>
                    </linearGradient>
                    <linearGradient id="pkt-pb-plus" x1="29" y1="27" x2="43" y2="41" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#E0F2FE"/>
                        <stop offset="45%" stop-color="#38BDF8"/>
                        <stop offset="100%" stop-color="#0284C7"/>
                    </linearGradient>
                    <radialGradient id="pkt-pb-glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.72"/>
                        <stop offset="62%" stop-color="#0284C7" stop-opacity="0.28"/>
                        <stop offset="100%" stop-color="#0284C7" stop-opacity="0"/>
                    </radialGradient>
                </defs>

                <!-- Glow biru langit lembut di belakang kartu & plus -->
                <circle cx="24" cy="25" r="18" fill="url(#pkt-pb-glow)"/>
                <circle cx="36" cy="34.5" r="10.5" fill="url(#pkt-pb-glow)"/>

                <!-- Gear perak kanan (di belakang kartu SIM) -->
                <g transform="translate(36.2,23.2)">
                    <path d="M0 -6.4L1.3 -6.2L1.7 -4.7L3 -4.2L4.2 -5L5.1 -4.1L4.3 -2.9L4.8 -1.6L6.3 -1.2L6.4 0L6.3 1.2L4.8 1.6L4.3 2.9L5.1 4.1L4.2 5L3 4.2L1.7 4.7L1.3 6.2L0 6.4L-1.3 6.2L-1.7 4.7L-3 4.2L-4.2 5L-5.1 4.1L-4.3 2.9L-4.8 1.6L-6.3 1.2L-6.4 0L-6.3 -1.2L-4.8 -1.6L-4.3 -2.9L-5.1 -4.1L-4.2 -5L-3 -4.2L-1.7 -4.7L-1.3 -6.2Z" fill="url(#pkt-pb-gear)" stroke="#334155" stroke-width="0.6"/>
                    <circle cx="0" cy="0" r="2.2" fill="#1B5E20" stroke="#CBD5E1" stroke-width="0.65"/>
                </g>

                <!-- Gear perak kecil kiri atas -->
                <g transform="translate(9.6,23.4)">
                    <path d="M0 -3.6L0.7 -3.5L1 -2.6L1.8 -2.3L2.5 -2.8L3 -2.2L2.5 -1.4L2.8 -0.7L3.6 -0.5L3.6 0.5L2.8 0.7L2.5 1.4L3 2.2L2.5 2.8L1.8 2.3L1 2.6L0.7 3.5L0 3.6L-0.7 3.5L-1 2.6L-1.8 2.3L-2.5 2.8L-3 2.2L-2.5 1.4L-2.8 0.7L-3.6 0.5L-3.6 -0.5L-2.8 -0.7L-2.5 -1.4L-3 -2.2L-2.5 -2.8L-1.8 -2.3L-1 -2.6L-0.7 -3.5Z" fill="url(#pkt-pb-gear)" stroke="#334155" stroke-width="0.45"/>
                    <circle cx="0" cy="0" r="1.25" fill="#1B5E20"/>
                </g>

                <!-- Gear perak sedang kiri bawah -->
                <g transform="translate(10.6,34)">
                    <path d="M0 -6.4L1.3 -6.2L1.7 -4.7L3 -4.2L4.2 -5L5.1 -4.1L4.3 -2.9L4.8 -1.6L6.3 -1.2L6.4 0L6.3 1.2L4.8 1.6L4.3 2.9L5.1 4.1L4.2 5L3 4.2L1.7 4.7L1.3 6.2L0 6.4L-1.3 6.2L-1.7 4.7L-3 4.2L-4.2 5L-5.1 4.1L-4.3 2.9L-4.8 1.6L-6.3 1.2L-6.4 0L-6.3 -1.2L-4.8 -1.6L-4.3 -2.9L-5.1 -4.1L-4.2 -5L-3 -4.2L-1.7 -4.7L-1.3 -6.2Z" fill="url(#pkt-pb-gear)" stroke="#334155" stroke-width="0.6"/>
                    <circle cx="0" cy="0" r="2.2" fill="#1B5E20" stroke="#CBD5E1" stroke-width="0.65"/>
                </g>

                <!-- Gelombang sinyal biru muda di kanan atas luar kartu SIM -->
                <g stroke-linecap="round" fill="none">
                    <path d="M32.4 10.6C34.2 10.6 35.8 12.2 35.8 14" stroke="#E0F2FE" stroke-width="1.6"/>
                    <path d="M32.4 7.8C36 7.8 38.8 10.6 38.8 14" stroke="#7DD3FC" stroke-width="1.65"/>
                    <path d="M32.4 4.9C37.8 4.9 41.8 9 41.8 14" stroke="#38BDF8" stroke-width="1.65"/>
                </g>

                <!-- Badan Kartu SIM Vertikal -->
                <path d="M15.8 8.2H27.2L34.4 15.2V37.6C34.4 39.4 32.9 40.9 31.1 40.9H15.8C14 40.9 12.5 39.4 12.5 37.6V11.5C12.5 9.7 14 8.2 15.8 8.2Z" fill="url(#pkt-pb-sim)" stroke="#7DD3FC" stroke-width="0.85"/>
                <!-- Highlight kilau atas kiri kartu -->
                <path d="M15.8 9.2H26.6L33.2 15.7V20L13.6 14V11.5C13.6 10.2 14.6 9.2 15.8 9.2Z" fill="#E0F2FE" opacity="0.22"/>

                <!-- Ikon sinyal / antena gelombang emas di bagian atas dalam kartu -->
                <g stroke="#FDE047" stroke-width="1.2" stroke-linecap="round" fill="none">
                    <circle cx="21.5" cy="15.9" r="1.2" fill="#FDE047" stroke="none"/>
                    <path d="M19.3 13.9C18.5 15.1 18.5 16.7 19.3 17.9"/>
                    <path d="M17.4 12.7C16.1 14.6 16.1 17.2 17.4 19.1"/>
                    <path d="M23.7 13.9C24.5 15.1 24.5 16.7 23.7 17.9"/>
                    <path d="M25.6 12.7C26.9 14.6 26.9 17.2 25.6 19.1"/>
                </g>

                <!-- Kotak chip kuningan/emas dengan garis sirkuit di tengah bawah -->
                <rect x="17.1" y="22.1" width="12.7" height="14.2" rx="2.1" fill="url(#pkt-pb-chip)" stroke="#78350F" stroke-width="0.75"/>
                <g stroke="#78350F" stroke-width="0.75" fill="none" stroke-linecap="round">
                    <line x1="21.2" y1="22.1" x2="21.2" y2="36.3"/>
                    <line x1="25.7" y1="22.1" x2="25.7" y2="36.3"/>
                    <line x1="17.1" y1="26.5" x2="21.2" y2="26.5"/>
                    <line x1="17.1" y1="31.5" x2="21.2" y2="31.5"/>
                    <line x1="25.7" y1="26.5" x2="29.8" y2="26.5"/>
                    <line x1="25.7" y1="31.5" x2="29.8" y2="31.5"/>
                    <rect x="21.2" y="25.6" width="4.5" height="6.8" rx="0.9" fill="#FDE047" fill-opacity="0.35"/>
                </g>

                <!-- Sparkles bintang biru muda -->
                <path d="M9.8 12.4L10.5 14.4L12.5 15.1L10.5 15.8L9.8 17.8L9.1 15.8L7.1 15.1L9.1 14.4Z" fill="#7DD3FC"/>
                <path d="M40.6 28.4L41.1 29.7L42.4 30.2L41.1 30.7L40.6 32L40.1 30.7L38.8 30.2L40.1 29.7Z" fill="#BAE6FD"/>

                <!-- Badge tanda plus (+) besar gradasi biru langit glowing -->
                <path d="M34 27.6H38V32.5H42.9V36.5H38V41.4H34V36.5H29.1V32.5H34V27.6Z" fill="url(#pkt-pb-plus)" stroke="#E0F2FE" stroke-width="0.95" stroke-linejoin="round"/>
            </svg>`
    };

    function getIconSvg(key) {
        return ICONS[key] || '';
    }

    global.PerakitanIcons = {
        ICONS,
        getIconSvg
    };
})(typeof window !== 'undefined' ? window : globalThis);
