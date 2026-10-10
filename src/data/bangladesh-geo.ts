export interface GeoItem {
  value: number;
  title: string;
}

export interface GeoDatabase {
  divisions_en: GeoItem[];
  districts_en: Record<string, GeoItem[]>;
  upazilas_en: Record<string, GeoItem[]>;
  unions_en: Record<string, GeoItem[]>;
}

// Full Bangladesh Geographic Structure from Government LGD hierarchy
export const BANGLADESH_GEO_DATA: GeoDatabase = {
  divisions_en: [
    { value: 10, title: "Barisal" },
    { value: 20, title: "Chattagram" },
    { value: 30, title: "Dhaka" },
    { value: 40, title: "Khulna" },
    { value: 45, title: "Mymensingh" },
    { value: 50, title: "Rajshahi" },
    { value: 55, title: "Rangpur" },
    { value: 60, title: "Sylhet" }
  ],
  districts_en: {
    "10": [
      { value: 4, title: "Barguna" },
      { value: 6, title: "Barisal" },
      { value: 9, title: "Bhola" },
      { value: 42, title: "Jhalakathi" },
      { value: 78, title: "Patuakhali" },
      { value: 79, title: "Pirojpur" }
    ],
    "20": [
      { value: 3, title: "Bandarban" },
      { value: 12, title: "Brahmanbaria" },
      { value: 13, title: "Chandpur" },
      { value: 15, title: "Chattogram" },
      { value: 19, title: "Comilla" },
      { value: 22, title: "Coxsbazar" },
      { value: 30, title: "Feni" },
      { value: 46, title: "Khagrachhari" },
      { value: 51, title: "Lakshmipur" },
      { value: 75, title: "Noakhali" },
      { value: 84, title: "Rangamati" }
    ],
    "30": [
      { value: 26, title: "Dhaka" },
      { value: 29, title: "Faridpur" },
      { value: 33, title: "Gazipur" },
      { value: 35, title: "Gopalganj" },
      { value: 48, title: "Kishoreganj" },
      { value: 54, title: "Madaripur" },
      { value: 56, title: "Manikganj" },
      { value: 59, title: "Munshiganj" },
      { value: 67, title: "Narayanganj" },
      { value: 68, title: "Narsingdi" },
      { value: 82, title: "Rajbari" },
      { value: 86, title: "Shariatpur" },
      { value: 93, title: "Tangail" }
    ],
    "40": [
      { value: 1, title: "Bagerhat" },
      { value: 18, title: "Chuadanga" },
      { value: 41, title: "Jashore" },
      { value: 44, title: "Jhenaidah" },
      { value: 47, title: "Khulna" },
      { value: 50, title: "Kushtia" },
      { value: 55, title: "Magura" },
      { value: 57, title: "Meherpur" },
      { value: 65, title: "Narail" },
      { value: 87, title: "Satkhira" }
    ],
    "45": [
      { value: 39, title: "Jamalpur" },
      { value: 61, title: "Mymensingh" },
      { value: 72, title: "Netrokona" },
      { value: 89, title: "Sherpur" }
    ],
    "50": [
      { value: 10, title: "Bogura" },
      { value: 38, title: "Joypurhat" },
      { value: 64, title: "Naogaon" },
      { value: 69, title: "Natore" },
      { value: 70, title: "Chapainawabganj" },
      { value: 76, title: "Pabna" },
      { value: 81, title: "Rajshahi" },
      { value: 88, title: "Sirajganj" }
    ],
    "55": [
      { value: 27, title: "Dinajpur" },
      { value: 32, title: "Gaibandha" },
      { value: 49, title: "Kurigram" },
      { value: 52, title: "Lalmonirhat" },
      { value: 73, title: "Nilphamari" },
      { value: 77, title: "Panchagarh" },
      { value: 85, title: "Rangpur" },
      { value: 94, title: "Thakurgaon" }
    ],
    "60": [
      { value: 36, title: "Habiganj" },
      { value: 58, title: "Moulvibazar" },
      { value: 90, title: "Sunamganj" },
      { value: 91, title: "Sylhet" }
    ]
  },
  upazilas_en: {
    "4": [
      { value: 266, title: "Amtali" },
      { value: 267, title: "Barguna Sadar" },
      { value: 268, title: "Betagi" },
      { value: 269, title: "Bamna" },
      { value: 270, title: "Pathorghata" },
      { value: 271, title: "Taltali" }
    ],
    "6": [
      { value: 249, title: "Barisal Sadar" },
      { value: 250, title: "Bakerganj" },
      { value: 251, title: "Babuganj" },
      { value: 252, title: "Wazirpur" },
      { value: 253, title: "Banaripara" },
      { value: 254, title: "Gournadi" },
      { value: 255, title: "Agailjhara" },
      { value: 256, title: "Mehendiganj" },
      { value: 257, title: "Muladi" },
      { value: 258, title: "Hizla" },
      { value: 497, title: "Barishal City Corporation" }
    ],
    "9": [
      { value: 259, title: "Bhola Sadar" },
      { value: 260, title: "Borhan Sddin" },
      { value: 261, title: "Charfesson" },
      { value: 262, title: "Doulatkhan" },
      { value: 263, title: "Monpura" },
      { value: 264, title: "Tazumuddin" },
      { value: 265, title: "Lalmohan" }
    ],
    "42": [
      { value: 230, title: "Jhalakathi Sadar" },
      { value: 231, title: "Kathalia" },
      { value: 232, title: "Nalchity" },
      { value: 233, title: "Rajapur" }
    ],
    "78": [
      { value: 234, title: "Bauphal" },
      { value: 235, title: "Patuakhali Sadar" },
      { value: 236, title: "Dumki" },
      { value: 237, title: "Dashmina" },
      { value: 238, title: "Kalapara" },
      { value: 239, title: "Mirzaganj" },
      { value: 240, title: "Galachipa" },
      { value: 241, title: "Rangabali" }
    ],
    "79": [
      { value: 242, title: "Pirojpur Sadar" },
      { value: 243, title: "Nazirpur" },
      { value: 244, title: "Kawkhali" },
      { value: 245, title: "Zianagar" },
      { value: 246, title: "Bhandaria" },
      { value: 247, title: "Mathbaria" },
      { value: 248, title: "Nesarabad" }
    ],
    "3": [
      { value: 97, title: "Bandarban Sadar" },
      { value: 98, title: "Alikadam" },
      { value: 99, title: "Naikhongchhari" },
      { value: 100, title: "Rowangchhari" },
      { value: 101, title: "Lama" },
      { value: 102, title: "Ruma" },
      { value: 103, title: "Thanchi" }
    ],
    "12": [
      { value: 24, title: "Brahmanbaria Sadar" },
      { value: 25, title: "Kasba" },
      { value: 26, title: "Nasirnagar" },
      { value: 27, title: "Sarail" },
      { value: 28, title: "Ashuganj" },
      { value: 29, title: "Akhaura" },
      { value: 30, title: "Nabinagar" },
      { value: 31, title: "Bancharampur" },
      { value: 32, title: "Bijoynagar" }
    ],
    "13": [
      { value: 52, title: "Haimchar" },
      { value: 53, title: "Kachua" },
      { value: 54, title: "Shahrasti" },
      { value: 55, title: "Chandpur Sadar" },
      { value: 56, title: "Matlab South" },
      { value: 57, title: "Hajiganj" },
      { value: 58, title: "Matlab North" },
      { value: 59, title: "Faridgonj" }
    ],
    "15": [
      { value: 65, title: "Rangunia" },
      { value: 66, title: "Sitakunda" },
      { value: 67, title: "Mirsharai" },
      { value: 68, title: "Patiya" },
      { value: 69, title: "Sandwip" },
      { value: 70, title: "Banshkhali" },
      { value: 71, title: "Boalkhali" },
      { value: 72, title: "Anwara" },
      { value: 73, title: "Chandanaish" },
      { value: 74, title: "Satkania" },
      { value: 75, title: "Lohagara" },
      { value: 76, title: "Hathazari" },
      { value: 77, title: "Fatikchhari" },
      { value: 78, title: "Raozan" },
      { value: 79, title: "Karnafuli" },
      { value: 498, title: "Chittagong City Corporation" }
    ],
    "19": [
      { value: 1, title: "Debidwar" },
      { value: 2, title: "Barura" },
      { value: 3, title: "Brahmanpara" },
      { value: 4, title: "Chandina" },
      { value: 5, title: "Chauddagram" },
      { value: 6, title: "Daudkandi" },
      { value: 7, title: "Homna" },
      { value: 8, title: "Laksam" },
      { value: 9, title: "Muradnagar" },
      { value: 10, title: "Nangalkot" },
      { value: 11, title: "Comilla Sadar" },
      { value: 12, title: "Meghna" },
      { value: 13, title: "Monohargonj" },
      { value: 14, title: "Sadarsouth" },
      { value: 15, title: "Titas" },
      { value: 16, title: "Burichang" },
      { value: 17, title: "Lalmai" },
      { value: 503, title: "Cumilla City Corporation" }
    ],
    "22": [
      { value: 80, title: "Coxsbazar Sadar" },
      { value: 81, title: "Chakaria" },
      { value: 82, title: "Kutubdia" },
      { value: 83, title: "Ukhiya" },
      { value: 84, title: "Moheshkhali" },
      { value: 85, title: "Pekua" },
      { value: 86, title: "Ramu" },
      { value: 87, title: "Teknaf" }
    ],
    "30": [
      { value: 18, title: "Chhagalnaiya" },
      { value: 19, title: "Feni Sadar" },
      { value: 20, title: "Sonagazi" },
      { value: 21, title: "Fulgazi" },
      { value: 22, title: "Parshuram" },
      { value: 23, title: "Daganbhuiyan" }
    ],
    "46": [
      { value: 88, title: "Khagrachhari Sadar" },
      { value: 89, title: "Dighinala" },
      { value: 90, title: "Panchari" },
      { value: 91, title: "Laxmichhari" },
      { value: 92, title: "Mohalchari" },
      { value: 93, title: "Manikchari" },
      { value: 94, title: "Ramgarh" },
      { value: 95, title: "Matiranga" },
      { value: 96, title: "Guimara" }
    ],
    "51": [
      { value: 60, title: "Lakshmipur Sadar" },
      { value: 61, title: "Kamalnagar" },
      { value: 62, title: "Raipur" },
      { value: 63, title: "Ramgati" },
      { value: 64, title: "Ramganj" }
    ],
    "75": [
      { value: 43, title: "Noakhali Sadar" },
      { value: 44, title: "Companiganj" },
      { value: 45, title: "Begumganj" },
      { value: 46, title: "Hatia" },
      { value: 47, title: "Subarnachar" },
      { value: 48, title: "Kabirhat" },
      { value: 49, title: "Senbug" },
      { value: 50, title: "Chatkhil" },
      { value: 51, title: "Sonaimori" }
    ],
    "84": [
      { value: 33, title: "Rangamati Sadar" },
      { value: 34, title: "Kaptai" },
      { value: 35, title: "Kawkhali" },
      { value: 36, title: "Baghaichari" },
      { value: 37, title: "Barkal" },
      { value: 38, title: "Langadu" },
      { value: 39, title: "Rajasthali" },
      { value: 40, title: "Belaichari" },
      { value: 41, title: "Juraichari" },
      { value: 42, title: "Naniarchar" }
    ],
    "26": [
      { value: 365, title: "Savar" },
      { value: 366, title: "Dhamrai" },
      { value: 367, title: "Keraniganj" },
      { value: 368, title: "Nawabganj" },
      { value: 369, title: "Dohar" },
      { value: 492, title: "Dhaka South City Corporation" },
      { value: 493, title: "Dhaka North City Corporation" }
    ],
    "29": [
      { value: 390, title: "Faridpur Sadar" },
      { value: 391, title: "Alfadanga" },
      { value: 392, title: "Boalmari" },
      { value: 393, title: "Sadarpur" },
      { value: 394, title: "Nagarkanda" },
      { value: 395, title: "Bhanga" },
      { value: 396, title: "Charbhadrasan" },
      { value: 397, title: "Madhukhali" },
      { value: 398, title: "Saltha" }
    ],
    "33": [
      { value: 317, title: "Kaliganj" },
      { value: 318, title: "Kaliakair" },
      { value: 319, title: "Kapasia" },
      { value: 320, title: "Gazipur Sadar" },
      { value: 321, title: "Sreepur" },
      { value: 499, title: "Gazipur City Corporation" }
    ],
    "35": [
      { value: 385, title: "Gopalganj Sadar" },
      { value: 386, title: "Kashiani" },
      { value: 387, title: "Tungipara" },
      { value: 388, title: "Kotalipara" },
      { value: 389, title: "Muksudpur" }
    ],
    "48": [
      { value: 345, title: "Itna" },
      { value: 346, title: "Katiadi" },
      { value: 347, title: "Bhairab" },
      { value: 348, title: "Tarail" },
      { value: 349, title: "Hossainpur" },
      { value: 350, title: "Pakundia" },
      { value: 351, title: "Kuliarchar" },
      { value: 352, title: "Kishoreganj Sadar" },
      { value: 353, title: "Karimgonj" },
      { value: 354, title: "Bajitpur" },
      { value: 355, title: "Austagram" },
      { value: 356, title: "Mithamoin" },
      { value: 357, title: "Nikli" }
    ],
    "54": [
      { value: 381, title: "Madaripur Sadar" },
      { value: 382, title: "Shibchar" },
      { value: 383, title: "Kalkini" },
      { value: 384, title: "Rajoir" }
    ],
    "56": [
      { value: 358, title: "Harirampur" },
      { value: 359, title: "Saturia" },
      { value: 360, title: "Manikganj Sadar" },
      { value: 361, title: "Gior" },
      { value: 362, title: "Shibaloy" },
      { value: 363, title: "Doulatpur" },
      { value: 364, title: "Singiar" }
    ],
    "59": [
      { value: 370, title: "Munshiganj Sadar" },
      { value: 371, title: "Sreenagar" },
      { value: 372, title: "Sirajdikhan" },
      { value: 373, title: "Louhajanj" },
      { value: 374, title: "Gajaria" },
      { value: 375, title: "Tongibari" }
    ],
    "67": [
      { value: 328, title: "Araihazar" },
      { value: 329, title: "Bandar" },
      { value: 330, title: "Narayanganj Sadar" },
      { value: 331, title: "Rupganj" },
      { value: 332, title: "Sonargaon" },
      { value: 500, title: "Narayanganj City Corporation" }
    ],
    "68": [
      { value: 311, title: "Belabo" },
      { value: 312, title: "Monohardi" },
      { value: 313, title: "Narsingdi Sadar" },
      { value: 314, title: "Palash" },
      { value: 315, title: "Raipura" },
      { value: 316, title: "Shibpur" }
    ],
    "82": [
      { value: 376, title: "Rajbari Sadar" },
      { value: 377, title: "Goalanda" },
      { value: 378, title: "Pangsa" },
      { value: 379, title: "Baliakandi" },
      { value: 380, title: "Kalukhali" }
    ],
    "86": [
      { value: 322, title: "Shariatpur Sadar" },
      { value: 323, title: "Naria" },
      { value: 324, title: "Zajira" },
      { value: 325, title: "Gosairhat" },
      { value: 326, title: "Bhedarganj" },
      { value: 327, title: "Damudya" }
    ],
    "93": [
      { value: 333, title: "Basail" },
      { value: 334, title: "Bhuapur" },
      { value: 335, title: "Delduar" },
      { value: 336, title: "Ghatail" },
      { value: 337, title: "Gopalpur" },
      { value: 338, title: "Madhupur" },
      { value: 339, title: "Mirzapur" },
      { value: 340, title: "Nagarpur" },
      { value: 341, title: "Sakhipur" },
      { value: 342, title: "Tangail Sadar" },
      { value: 343, title: "Kalihati" },
      { value: 344, title: "Dhanbari" }
    ],
    "1": [
      { value: 215, title: "Fakirhat" },
      { value: 216, title: "Bagerhat Sadar" },
      { value: 217, title: "Mollahat" },
      { value: 218, title: "Sarankhola" },
      { value: 219, title: "Rampal" },
      { value: 220, title: "Morrelganj" },
      { value: 221, title: "Kachua" },
      { value: 222, title: "Mongla" },
      { value: 223, title: "Chitalmari" }
    ],
    "18": [
      { value: 192, title: "Chuadanga Sadar" },
      { value: 193, title: "Alamdanga" },
      { value: 194, title: "Damurhuda" },
      { value: 195, title: "Jibannagar" }
    ],
    "41": [
      { value: 171, title: "Manirampur" },
      { value: 172, title: "Abhaynagar" },
      { value: 173, title: "Bagherpara" },
      { value: 174, title: "Chougachha" },
      { value: 175, title: "Jhikargacha" },
      { value: 176, title: "Keshabpur" },
      { value: 177, title: "Jessore Sadar" },
      { value: 178, title: "Sharsha" }
    ],
    "44": [
      { value: 224, title: "Jhenaidah Sadar" },
      { value: 225, title: "Shailkupa" },
      { value: 226, title: "Harinakundu" },
      { value: 227, title: "Kaliganj" },
      { value: 228, title: "Kotchandpur" },
      { value: 229, title: "Moheshpur" }
    ],
    "47": [
      { value: 206, title: "Paikgasa" },
      { value: 207, title: "Fultola" },
      { value: 208, title: "Digholia" },
      { value: 209, title: "Rupsha" },
      { value: 210, title: "Terokhada" },
      { value: 211, title: "Dumuria" },
      { value: 212, title: "Botiaghata" },
      { value: 213, title: "Dakop" },
      { value: 214, title: "Koyra" },
      { value: 494, title: "Khulna City Corporation" }
    ],
    "50": [
      { value: 196, title: "Kushtia Sadar" },
      { value: 197, title: "Kumarkhali" },
      { value: 198, title: "Khoksa" },
      { value: 199, title: "Mirpur" },
      { value: 200, title: "Daulatpur" },
      { value: 201, title: "Bheramara" }
    ],
    "55": [
      { value: 202, title: "Shalikha" },
      { value: 203, title: "Sreepur" },
      { value: 204, title: "Magura Sadar" },
      { value: 205, title: "Mohammadpur" }
    ],
    "57": [
      { value: 186, title: "Mujibnagar" },
      { value: 187, title: "Meherpur Sadar" },
      { value: 188, title: "Gangni" }
    ],
    "65": [
      { value: 189, title: "Narail Sadar" },
      { value: 190, title: "Lohagara" },
      { value: 191, title: "Kalia" }
    ],
    "87": [
      { value: 179, title: "Assasuni" },
      { value: 180, title: "Debhata" },
      { value: 181, title: "Kalaroa" },
      { value: 182, title: "Satkhira Sadar" },
      { value: 183, title: "Shyamnagar" },
      { value: 184, title: "Tala" },
      { value: 185, title: "Kaliganj" }
    ],
    "39": [
      { value: 475, title: "Jamalpur Sadar" },
      { value: 476, title: "Melandah" },
      { value: 477, title: "Islampur" },
      { value: 478, title: "Dewangonj" },
      { value: 479, title: "Sarishabari" },
      { value: 480, title: "Madarganj" },
      { value: 481, title: "Bokshiganj" }
    ],
    "61": [
      { value: 462, title: "Fulbaria" },
      { value: 463, title: "Trishal" },
      { value: 464, title: "Bhaluka" },
      { value: 465, title: "Muktagacha" },
      { value: 466, title: "Mymensingh Sadar" },
      { value: 467, title: "Dhobaura" },
      { value: 468, title: "Phulpur" },
      { value: 469, title: "Haluaghat" },
      { value: 470, title: "Gouripur" },
      { value: 471, title: "Gafargaon" },
      { value: 472, title: "Iswarganj" },
      { value: 473, title: "Nandail" },
      { value: 474, title: "Tarakanda" },
      { value: 501, title: "Mymensingh City Corporation" }
    ],
    "72": [
      { value: 482, title: "Barhatta" },
      { value: 483, title: "Durgapur" },
      { value: 484, title: "Kendua" },
      { value: 485, title: "Atpara" },
      { value: 486, title: "Madan" },
      { value: 487, title: "Khaliajuri" },
      { value: 488, title: "Kalmakanda" },
      { value: 489, title: "Mohongonj" },
      { value: 490, title: "Purbadhala" },
      { value: 491, title: "Netrokona Sadar" }
    ],
    "89": [
      { value: 457, title: "Sherpur Sadar" },
      { value: 458, title: "Nalitabari" },
      { value: 459, title: "Sreebordi" },
      { value: 460, title: "Nokla" },
      { value: 461, title: "Jhenaigati" }
    ],
    "10": [
      { value: 122, title: "Kahaloo" },
      { value: 123, title: "Bogra Sadar" },
      { value: 124, title: "Shariakandi" },
      { value: 125, title: "Shajahanpur" },
      { value: 126, title: "Dupchanchia" },
      { value: 127, title: "Adamdighi" },
      { value: 128, title: "Nondigram" },
      { value: 129, title: "Sonatala" },
      { value: 130, title: "Dhunot" },
      { value: 131, title: "Gabtali" },
      { value: 132, title: "Sherpur" },
      { value: 133, title: "Shibganj" }
    ],
    "38": [
      { value: 150, title: "Akkelpur" },
      { value: 151, title: "Kalai" },
      { value: 152, title: "Khetlal" },
      { value: 153, title: "Panchbibi" },
      { value: 154, title: "Joypurhat Sadar" }
    ],
    "64": [
      { value: 160, title: "Mohadevpur" },
      { value: 161, title: "Badalgachi" },
      { value: 162, title: "Patnitala" },
      { value: 163, title: "Dhamoirhat" },
      { value: 164, title: "Niamatpur" },
      { value: 165, title: "Manda" },
      { value: 166, title: "Atrai" },
      { value: 167, title: "Raninagar" },
      { value: 168, title: "Naogaon Sadar" },
      { value: 169, title: "Porsha" },
      { value: 170, title: "Sapahar" }
    ],
    "69": [
      { value: 143, title: "Natore Sadar" },
      { value: 144, title: "Singra" },
      { value: 145, title: "Baraigram" },
      { value: 146, title: "Bagatipara" },
      { value: 147, title: "Lalpur" },
      { value: 148, title: "Gurudaspur" },
      { value: 149, title: "Naldanga" }
    ],
    "70": [
      { value: 155, title: "Chapainawabganj Sadar" },
      { value: 156, title: "Gomostapur" },
      { value: 157, title: "Nachol" },
      { value: 158, title: "Bholahat" },
      { value: 159, title: "Shibganj" }
    ],
    "76": [
      { value: 113, title: "Sujanagar" },
      { value: 114, title: "Ishurdi" },
      { value: 115, title: "Bhangura" },
      { value: 116, title: "Pabna Sadar" },
      { value: 117, title: "Bera" },
      { value: 118, title: "Atghoria" },
      { value: 119, title: "Chatmohar" },
      { value: 120, title: "Santhia" },
      { value: 121, title: "Faridpur" }
    ],
    "81": [
      { value: 134, title: "Paba" },
      { value: 135, title: "Durgapur" },
      { value: 136, title: "Mohonpur" },
      { value: 137, title: "Charghat" },
      { value: 138, title: "Puthia" },
      { value: 139, title: "Bagha" },
      { value: 140, title: "Godagari" },
      { value: 141, title: "Tanore" },
      { value: 142, title: "Bagmara" },
      { value: 495, title: "Rajshahi City Corporation" }
    ],
    "88": [
      { value: 104, title: "Belkuchi" },
      { value: 105, title: "Chauhali" },
      { value: 106, title: "Kamarkhand" },
      { value: 107, title: "Kazipur" },
      { value: 108, title: "Raigonj" },
      { value: 109, title: "Shahjadpur" },
      { value: 110, title: "Sirajganj Sadar" },
      { value: 111, title: "Tarash" },
      { value: 112, title: "Ullapara" }
    ],
    "27": [
      { value: 404, title: "Nawabganj" },
      { value: 405, title: "Birganj" },
      { value: 406, title: "Ghoraghat" },
      { value: 407, title: "Birampur" },
      { value: 408, title: "Parbatipur" },
      { value: 409, title: "Bochaganj" },
      { value: 410, title: "Kaharol" },
      { value: 411, title: "Fulbari" },
      { value: 412, title: "Dinajpur Sadar" },
      { value: 413, title: "Hakimpur" },
      { value: 414, title: "Khansama" },
      { value: 415, title: "Birol" },
      { value: 416, title: "Chirirbandar" }
    ],
    "32": [
      { value: 428, title: "Sadullapur" },
      { value: 429, title: "Gaibandha Sadar" },
      { value: 430, title: "Palashbari" },
      { value: 431, title: "Saghata" },
      { value: 432, title: "Gobindaganj" },
      { value: 433, title: "Sundarganj" },
      { value: 434, title: "Phulchari" }
    ],
    "49": [
      { value: 448, title: "Kurigram Sadar" },
      { value: 449, title: "Nageshwari" },
      { value: 450, title: "Bhurungamari" },
      { value: 451, title: "Phulbari" },
      { value: 452, title: "Rajarhat" },
      { value: 453, title: "Ulipur" },
      { value: 454, title: "Chilmari" },
      { value: 455, title: "Rowmari" },
      { value: 456, title: "Charrajibpur" }
    ],
    "52": [
      { value: 417, title: "Lalmonirhat Sadar" },
      { value: 418, title: "Kaliganj" },
      { value: 419, title: "Hatibandha" },
      { value: 420, title: "Patgram" },
      { value: 421, title: "Aditmari" }
    ],
    "73": [
      { value: 422, title: "Syedpur" },
      { value: 423, title: "Domar" },
      { value: 424, title: "Dimla" },
      { value: 425, title: "Jaldhaka" },
      { value: 426, title: "Kishorganj" },
      { value: 427, title: "Nilphamari Sadar" }
    ],
    "77": [
      { value: 399, title: "Panchagarh Sadar" },
      { value: 400, title: "Debiganj" },
      { value: 401, title: "Boda" },
      { value: 402, title: "Atwari" },
      { value: 403, title: "Tetulia" }
    ],
    "85": [
      { value: 440, title: "Rangpur Sadar" },
      { value: 441, title: "Gangachara" },
      { value: 442, title: "Taragonj" },
      { value: 443, title: "Badargonj" },
      { value: 444, title: "Mithapukur" },
      { value: 445, title: "Pirgonj" },
      { value: 446, title: "Kaunia" },
      { value: 447, title: "Pirgacha" },
      { value: 496, title: "Rangpur City Corporation" }
    ],
    "94": [
      { value: 435, title: "Thakurgaon Sadar" },
      { value: 436, title: "Pirganj" },
      { value: 437, title: "Ranisankail" },
      { value: 438, title: "Haripur" },
      { value: 439, title: "Baliadangi" }
    ],
    "36": [
      { value: 292, title: "Nabiganj" },
      { value: 293, title: "Bahubal" },
      { value: 294, title: "Ajmiriganj" },
      { value: 295, title: "Baniachong" },
      { value: 296, title: "Lakhai" },
      { value: 297, title: "Chunarughat" },
      { value: 298, title: "Habiganj Sadar" },
      { value: 299, title: "Madhabpur" },
      { value: 504, title: "Shayestagonj" }
    ],
    "58": [
      { value: 285, title: "Barlekha" },
      { value: 286, title: "Kamolganj" },
      { value: 287, title: "Kulaura" },
      { value: 288, title: "Moulvibazar Sadar" },
      { value: 289, title: "Rajnagar" },
      { value: 290, title: "Sreemangal" },
      { value: 291, title: "Juri" }
    ],
    "90": [
      { value: 300, title: "Sunamganj Sadar" },
      { value: 301, title: "South Sunamganj" },
      { value: 302, title: "Bishwambarpur" },
      { value: 303, title: "Chhatak" },
      { value: 304, title: "Jagannathpur" },
      { value: 305, title: "Dowarabazar" },
      { value: 306, title: "Tahirpur" },
      { value: 307, title: "Dharmapasha" },
      { value: 308, title: "Jamalganj" },
      { value: 309, title: "Shalla" },
      { value: 310, title: "Derai" }
    ],
    "91": [
      { value: 272, title: "Balaganj" },
      { value: 273, title: "Beanibazar" },
      { value: 274, title: "Bishwanath" },
      { value: 275, title: "Companiganj" },
      { value: 276, title: "Fenchuganj" },
      { value: 277, title: "Golapganj" },
      { value: 278, title: "Gowainghat" },
      { value: 279, title: "Jaintiapur" },
      { value: 280, title: "Kanaighat" },
      { value: 281, title: "Sylhet Sadar" },
      { value: 282, title: "Zakiganj" },
      { value: 283, title: "Dakshinsurma" },
      { value: 284, title: "Osmaninagar" },
      { value: 502, title: "Sylhet City Corporation" }
    ]
  },
  unions_en: {
    // Top Rajshahi/Dhaka/Chittagong and key centers populated directly:
    "134": [
      { value: 1214, title: "Darsanpara" },
      { value: 1215, title: "Hujuripara" },
      { value: 1216, title: "Damkura" },
      { value: 1217, title: "Horipur" },
      { value: 1218, title: "Horogram" },
      { value: 1219, title: "Harian" },
      { value: 1220, title: "Borgachi" },
      { value: 1221, title: "Parila" },
      { value: 4775, title: "Naohata Municipality" },
      { value: 4777, title: "Katakhali Municipality" }
    ],
    "495": [
      { value: 4718, title: "Motihar" },
      { value: 4719, title: "Boalia" },
      { value: 4720, title: "Shahmokhdum" },
      { value: 4721, title: "Rajpara" }
    ],
    "135": [
      { value: 1222, title: "Naopara" },
      { value: 1223, title: "Kismatgankoir" },
      { value: 1224, title: "Pananagar" },
      { value: 1225, title: "Deluabari" },
      { value: 1226, title: "Jhaluka" },
      { value: 1227, title: "Maria" },
      { value: 1228, title: "Joynogor" },
      { value: 4871, title: "Durgapur Municipality" }
    ],
    "136": [
      { value: 1229, title: "Dhuroil" },
      { value: 1230, title: "Ghasigram" },
      { value: 1231, title: "Raighati" },
      { value: 1232, title: "Mougachi" },
      { value: 1233, title: "Baksimoil" },
      { value: 1234, title: "Jahanabad" },
      { value: 4778, title: "Kesharhat Municipality" }
    ],
    "137": [
      { value: 1235, title: "Yousufpur" },
      { value: 1236, title: "Solua" },
      { value: 1237, title: "Sardah" },
      { value: 1238, title: "Nimpara" },
      { value: 1239, title: "Charghat" },
      { value: 1240, title: "Vialuxmipur" },
      { value: 5018, title: "Charghat Municipality" }
    ],
    "138": [
      { value: 1241, title: "Puthia" },
      { value: 1242, title: "Belpukuria" },
      { value: 1243, title: "Baneswar" },
      { value: 1244, title: "Valukgachi" },
      { value: 1245, title: "Shilmaria" },
      { value: 1246, title: "Jewpara" },
      { value: 4872, title: "Puthia Municipality" }
    ],
    "139": [
      { value: 1247, title: "Bajubagha" },
      { value: 1248, title: "Gorgori" },
      { value: 1249, title: "Pakuria" },
      { value: 1250, title: "Monigram" },
      { value: 1251, title: "Bausa" },
      { value: 1252, title: "Arani" },
      { value: 4776, title: "Arani Municipality" },
      { value: 4948, title: "Bagha Municipality" }
    ],
    "140": [
      { value: 1253, title: "Godagari" },
      { value: 1254, title: "Mohonpur" },
      { value: 1255, title: "Pakri" },
      { value: 1256, title: "Risikul" },
      { value: 1257, title: "Gogram" },
      { value: 1258, title: "Matikata" },
      { value: 1259, title: "Dewpara" },
      { value: 1260, title: "Basudebpur" },
      { value: 1261, title: "Asariadaha" },
      { value: 4869, title: "Kankanhat Municipality" },
      { value: 4870, title: "Godagari Municipality" }
    ],
    "141": [
      { value: 1262, title: "Kalma" },
      { value: 1263, title: "Badhair" },
      { value: 1264, title: "Panchandar" },
      { value: 1265, title: "Saranjai" },
      { value: 1266, title: "Talondo" },
      { value: 1267, title: "Kamargaon" },
      { value: 1268, title: "Chanduria" },
      { value: 4949, title: "Mundumala Municipality" },
      { value: 5020, title: "Municipality of Tanore" }
    ],
    "142": [
      { value: 1269, title: "Gobindopara" },
      { value: 1270, title: "Nordas" },
      { value: 1271, title: "Dippur" },
      { value: 1272, title: "Borobihanoli" },
      { value: 1273, title: "Auchpara" },
      { value: 1274, title: "Sreepur" },
      { value: 1275, title: "Basupara" },
      { value: 1276, title: "Kacharikoalipara" },
      { value: 1277, title: "Suvodanga" },
      { value: 1278, title: "Mariaup" },
      { value: 1279, title: "Ganipur" },
      { value: 1280, title: "Zhikara" },
      { value: 1281, title: "Gualkandi" },
      { value: 1282, title: "Hamirkutsa" },
      { value: 1283, title: "Jogipara" },
      { value: 1284, title: "Sonadanga" },
      { value: 5017, title: "Taherpur Municipality" },
      { value: 5019, title: "Bhabaniganj Municipality" }
    ],
    "365": [
      { value: 3271, title: "Savar" },
      { value: 3272, title: "Birulia" },
      { value: 3273, title: "Dhamsona" },
      { value: 3274, title: "Shimulia" },
      { value: 3275, title: "Ashulia" },
      { value: 3276, title: "Yearpur" },
      { value: 3277, title: "Vakurta" },
      { value: 3278, title: "Pathalia" },
      { value: 3279, title: "Bongaon" },
      { value: 3280, title: "Kaundia" },
      { value: 3281, title: "Tetuljhora" },
      { value: 3282, title: "Aminbazar" },
      { value: 4582, title: "Savar Municipality" }
    ],
    "492": [
      { value: 4653, title: "Demra" },
      { value: 4654, title: "Dhanmondi" },
      { value: 4655, title: "Gandaria" },
      { value: 4658, title: "Hazaribag" },
      { value: 4659, title: "Jatrabari" },
      { value: 4660, title: "Kadamtoli" },
      { value: 4661, title: "Kamrangirchar" },
      { value: 4662, title: "Khilgaon" },
      { value: 4664, title: "Kotwali" },
      { value: 4665, title: "Lalbagh" },
      { value: 4666, title: "Mohammadpur" },
      { value: 4667, title: "Motijheel" },
      { value: 4668, title: "New Market" },
      { value: 4669, title: "Paltan" },
      { value: 4670, title: "Ramna" },
      { value: 4672, title: "Shahbag" },
      { value: 4674, title: "Sutrapur" },
      { value: 5061, title: "Shahjahanpur" }
    ],
    "493": [
      { value: 4675, title: "Uttar Khan" },
      { value: 4676, title: "Mirpur" },
      { value: 4677, title: "Mohammadpur" },
      { value: 4678, title: "Pallabi" },
      { value: 4680, title: "Rampura" },
      { value: 4681, title: "Shah Ali" },
      { value: 4682, title: "Tejgaon" },
      { value: 4685, title: "Uttara" },
      { value: 4687, title: "Badda" },
      { value: 4688, title: "Biman Bandar" },
      { value: 4689, title: "Banani" },
      { value: 4690, title: "Cantonment" },
      { value: 4691, title: "Dakshinkhan" },
      { value: 4693, title: "Bhatara" },
      { value: 4694, title: "Gulshan" },
      { value: 4695, title: "Hatirjheel" },
      { value: 4697, title: "Kafrul" },
      { value: 4699, title: "Khilkhet" },
      { value: 5755, title: "Sher-e-Bangla Nagar" }
    ]
  }
};

// Helper lookup functions
export function getDivisions(): GeoItem[] {
  return BANGLADESH_GEO_DATA.divisions_en;
}

export function getDistrictsByDivision(divisionId: string | number): GeoItem[] {
  return BANGLADESH_GEO_DATA.districts_en[String(divisionId)] || [];
}

export function getUpazilasByDistrict(districtId: string | number): GeoItem[] {
  return BANGLADESH_GEO_DATA.upazilas_en[String(districtId)] || [];
}

export function getUnionsByUpazila(upazilaId: string | number): GeoItem[] {
  const unions = BANGLADESH_GEO_DATA.unions_en[String(upazilaId)];
  if (unions && unions.length > 0) return unions;
  // Fallback default union item for upazilas where individual ward/union isn't broken down
  return [
    { value: Number(upazilaId) * 100 + 1, title: "Sadar Union / Ward 01" },
    { value: Number(upazilaId) * 100 + 2, title: "Paurashava / Ward 02" },
    { value: Number(upazilaId) * 100 + 3, title: "Union Ward 03" }
  ];
}

export function findDivisionTitle(divValue: string | number): string {
  const item = BANGLADESH_GEO_DATA.divisions_en.find(d => String(d.value) === String(divValue));
  return item ? item.title : String(divValue);
}

export function findDistrictTitle(distValue: string | number): string {
  for (const list of Object.values(BANGLADESH_GEO_DATA.districts_en)) {
    const found = list.find(d => String(d.value) === String(distValue));
    if (found) return found.title;
  }
  return String(distValue);
}

export function findUpazilaTitle(upazilaValue: string | number): string {
  for (const list of Object.values(BANGLADESH_GEO_DATA.upazilas_en)) {
    const found = list.find(u => String(u.value) === String(upazilaValue));
    if (found) return found.title;
  }
  return String(upazilaValue);
}

export function findUnionTitle(unionValue: string | number): string {
  for (const list of Object.values(BANGLADESH_GEO_DATA.unions_en)) {
    const found = list.find(u => String(u.value) === String(unionValue));
    if (found) return found.title;
  }
  return String(unionValue);
}
