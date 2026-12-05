'use client';

import React, { useState, useRef, useEffect, useMemo, useId } from 'react';

export const INDONESIA_CITIES: string[] = [
  // DI Yogyakarta
  'Yogyakarta',
  'Sleman',
  'Bantul',
  'Kulon Progo',
  'Gunungkidul',
  // DKI Jakarta
  'Jakarta Selatan',
  'Jakarta Pusat',
  'Jakarta Barat',
  'Jakarta Timur',
  'Jakarta Utara',
  'Kepulauan Seribu',
  // Jawa Barat & Banten
  'Bandung',
  'Kabupaten Bandung',
  'Bandung Barat',
  'Cimahi',
  'Bekasi',
  'Kabupaten Bekasi',
  'Bogor',
  'Kabupaten Bogor',
  'Depok',
  'Tangerang',
  'Tangerang Selatan',
  'Kabupaten Tangerang',
  'Serang',
  'Cilegon',
  'Cirebon',
  'Tasikmalaya',
  'Sukabumi',
  'Karawang',
  'Purwakarta',
  'Garut',
  'Subang',
  'Sumedang',
  'Indramayu',
  // Jawa Tengah
  'Semarang',
  'Kabupaten Semarang',
  'Surakarta (Solo)',
  'Magelang',
  'Salatiga',
  'Pekalongan',
  'Tegal',
  'Purwokerto (Banyumas)',
  'Cilacap',
  'Klaten',
  'Sukoharjo',
  'Karanganyar',
  'Boyolali',
  'Sragen',
  'Wonogiri',
  'Kudus',
  'Jepara',
  'Pati',
  'Demak',
  'Kendal',
  'Kebumen',
  'Purworejo',
  'Wonosobo',
  'Temanggung',
  'Brebes',
  'Pemalang',
  // Jawa Timur
  'Surabaya',
  'Malang',
  'Kabupaten Malang',
  'Batu',
  'Sidoarjo',
  'Gresik',
  'Mojokerto',
  'Pasuruan',
  'Probolinggo',
  'Kediri',
  'Blitar',
  'Tulungagung',
  'Madiun',
  'Jember',
  'Banyuwangi',
  'Lumajang',
  'Bondowoso',
  'Situbondo',
  'Lamongan',
  'Tuban',
  'Bojonegoro',
  'Ngawi',
  'Ponorogo',
  'Nganjuk',
  'Jombang',
  'Bangkalan',
  'Pamekasan',
  'Sumenep',
  // Bali & Nusa Tenggara
  'Denpasar',
  'Badung',
  'Gianyar',
  'Tabanan',
  'Buleleng (Singaraja)',
  'Klungkung',
  'Karangasem',
  'Mataram',
  'Lombok Barat',
  'Lombok Tengah',
  'Lombok Timur',
  'Bima',
  'Sumbawa',
  'Kupang',
  'Labuan Bajo (Manggarai Barat)',
  'Ende',
  'Maumere (Sikka)',
  // Sumatera
  'Medan',
  'Binjai',
  'Deli Serdang',
  'Pematangsiantar',
  'Tebing Tinggi',
  'Padangsidimpuan',
  'Banda Aceh',
  'Lhokseumawe',
  'Langsa',
  'Sabang',
  'Padang',
  'Bukittinggi',
  'Payakumbuh',
  'Pekanbaru',
  'Dumai',
  'Batam',
  'Tanjung Pinang',
  'Bintan',
  'Jambi',
  'Palembang',
  'Lubuklinggau',
  'Prabumulih',
  'Bengkulu',
  'Bandar Lampung',
  'Metro',
  'Pangkal Pinang',
  // Kalimantan
  'Pontianak',
  'Singkawang',
  'Palangka Raya',
  'Banjarmasin',
  'Banjarbaru',
  'Balikpapan',
  'Samarinda',
  'Bontang',
  'Kutai Kartanegara',
  'Tarakan',
  // Sulawesi
  'Makassar',
  'Gowa',
  'Parepare',
  'Palopo',
  'Kendari',
  'Baubau',
  'Palu',
  'Mamuju',
  'Manado',
  'Bitung',
  'Tomohon',
  'Kotamobagu',
  'Gorontalo',
  // Maluku & Papua
  'Ambon',
  'Tual',
  'Ternate',
  'Tidore Kepulauan',
  'Jayapura',
  'Sentani (Jayapura)',
  'Merauke',
  'Timika (Mimika)',
  'Sorong',
  'Manokwari',
];

interface CityComboboxProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  inputStyle?: React.CSSProperties;
}

export default function CityCombobox({
  id,
  value,
  onChange,
  placeholder = 'Cari atau ketik kota / wilayah...',
  disabled = false,
  inputStyle,
}: CityComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredCities = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return INDONESIA_CITIES;
    const startsWithMatches: string[] = [];
    const containsMatches: string[] = [];
    for (const city of INDONESIA_CITIES) {
      const lower = city.toLowerCase();
      if (lower.startsWith(q)) startsWithMatches.push(city);
      else if (lower.includes(q)) containsMatches.push(city);
    }
    return [...startsWithMatches, ...containsMatches];
  }, [value]);

  const handleSelectCity = (city: string) => {
    onChange(city);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setIsOpen(true);
  };

  const baseInputStyle: React.CSSProperties = {
    width: '100%',
    height: 48,
    padding: '0 14px',
    paddingRight: value ? 62 : 38,
    borderRadius: 14,
    border: isFocused ? '1px solid #141413' : '1px solid #E2DFDA',
    backgroundColor: isFocused ? '#FFFFFF' : '#FAF8F6',
    fontSize: 14,
    color: '#141413',
    outline: 'none',
    fontFamily: 'inherit',
    transition: 'border-color 0.18s ease, background-color 0.18s ease',
    boxSizing: 'border-box',
    ...inputStyle,
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ position: 'relative' }}>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onFocus={() => {
            setIsFocused(true);
            setIsOpen(true);
          }}
          onBlur={() => {
            setIsFocused(false);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
            } else if (e.key === 'Enter' && isOpen && filteredCities.length > 0) {
              // Izinkan memilih hasil pertama jika user menekan Enter saat dropdown terbuka
              const exact = filteredCities.find(
                (c) => c.toLowerCase() === value.trim().toLowerCase()
              );
              if (!exact) {
                e.preventDefault();
                handleSelectCity(filteredCities[0]);
              } else {
                setIsOpen(false);
              }
            }
          }}
          style={baseInputStyle}
        />

        {/* Tombol clear (×) & chevron-down */}
        <div
          style={{
            position: 'absolute',
            right: 10,
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          {value && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Hapus pilihan kota"
              style={{
                width: 22,
                height: 22,
                borderRadius: '50%',
                border: 'none',
                backgroundColor: 'transparent',
                color: '#767676',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#EAE6E1';
                e.currentTarget.style.color = '#141413';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = '#767676';
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={isOpen ? 'Tutup daftar kota' : 'Buka daftar kota'}
            style={{
              width: 24,
              height: 24,
              border: 'none',
              backgroundColor: 'transparent',
              color: '#696969',
              cursor: disabled ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease, color 0.15s ease',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        </div>
      </div>

      {isOpen && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 80,
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2DFDA',
            borderRadius: 14,
            boxShadow: '0 12px 28px rgba(20, 20, 19, 0.12)',
            maxHeight: 180,
            overflowY: 'auto',
            padding: '4px',
          }}
        >
          {filteredCities.length > 0 ? (
            filteredCities.map((city) => {
              const isSelected = city.toLowerCase() === value.trim().toLowerCase();
              return (
                <button
                  key={city}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectCity(city);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: 'none',
                    backgroundColor: isSelected ? '#F3F0EE' : 'transparent',
                    color: '#141413',
                    fontSize: 13.5,
                    fontWeight: isSelected ? 600 : 400,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'background-color 0.14s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#F3F0EE';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = isSelected ? '#F3F0EE' : 'transparent';
                  }}
                >
                  <span>{city}</span>
                  {isSelected && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F37338" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })
          ) : (
            <div
              style={{
                padding: '10px 12px',
                fontSize: 12.5,
                color: '#767676',
                lineHeight: 1.45,
              }}
            >
              Kota tidak ada di daftar. Kamu tetap bisa menggunakan &ldquo;{value.trim()}&rdquo; sebagai alamat manual.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
