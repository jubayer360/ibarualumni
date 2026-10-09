/**
 * Official Seed Data: BBA 06 (BB6) Batch
 * Preserves the exact 54 uploaded data rows from the seed spreadsheet.
 * 
 * NOTE: This is SEED DATA ONLY for the staging pipeline.
 * It is NOT the public alumni database.
 */

export interface RawSeedRow {
  batch_code: string;
  email: string;
  student_id: string;
  name: string;
  phone: string;
}

export const RAW_BB6_SEED_DATA: RawSeedRow[] = [
  { batch_code: 'BB6', email: 'amretopaul@gmail.com', student_id: '2113285101', name: 'Amreto Kumer Paul', phone: '01794558197' },
  { batch_code: 'BB6', email: 'kumeramreto@gmail.com', student_id: '2113285101', name: 'Amreto Kumer Paul', phone: '01794558197' },
  { batch_code: 'BB6', email: 'nasifsafi@gmail.com', student_id: '2113285102', name: 'Md. Nasif Safi', phone: '01772841338' },
  { batch_code: 'BB6', email: 'salmanru1233@gmail.com', student_id: '2113285103', name: 'Mostafa Salman', phone: '01997727312' },
  { batch_code: 'BB6', email: 'rifatasfiazz2002@gmail.com', student_id: '2113285105', name: 'Mosa:Rifa Tasfia', phone: '01719215632' },
  { batch_code: 'BB6', email: 'rifatasfiazz2002@gmail.com', student_id: '2113285105', name: 'Mosa:Rifa Tasfia', phone: '01719215632' },
  { batch_code: 'BB6', email: 'mdsamaunislam966@gmail.com', student_id: '2113285107', name: 'Md Samaun Miya', phone: '01737937988' },
  { batch_code: 'BB6', email: 'mdforhad3501@gmail.com', student_id: '2113285108', name: 'MD FORHAD MIA', phone: '01929173501' },
  { batch_code: 'BB6', email: 'israhan48@icloud.com', student_id: '2113285109', name: 'Farhan Israq', phone: '01770880188' },
  { batch_code: 'BB6', email: 'suraiyaakter6v6@gmail.com', student_id: '2113285111', name: 'SURAIYA AKTER', phone: '01771435168' },
  { batch_code: 'BB6', email: 'mostakimali012@gmail.com', student_id: '2113285112', name: 'Md Mostakim Ali', phone: '01773285977' },
  { batch_code: 'BB6', email: 'sagorroy75785@gmail.com', student_id: '2113285113', name: 'Sagor Ray', phone: '01783841099' },
  { batch_code: 'BB6', email: 'sagorroy75785@gmail.com', student_id: '2113285113', name: 'Sagor Ray', phone: '01783841099' },
  { batch_code: 'BB6', email: 'shakibbm46@gmail.com', student_id: '2113285114', name: 'B A M Shakib Hoshain', phone: '01567876493' },
  { batch_code: 'BB6', email: 'roufrouf235343@gmail.com', student_id: '2113285115', name: 'Md Abdur Rouf', phone: '01518673505' },
  { batch_code: 'BB6', email: 'afshanashimu9@gmail.com', student_id: '2113285116', name: 'Most. Afshana Akhter', phone: '01710787176' },
  { batch_code: 'BB6', email: 'minhaj21132@gmail.com', student_id: '2113285117', name: 'Md. Minhaj Mollah', phone: '01636139604' },
  { batch_code: 'BB6', email: 'tanvirsarker1003@gmail.com', student_id: '2113285118', name: 'Md. Tanvir Sarker', phone: '01707454333' },
  { batch_code: 'BB6', email: 'abusaeedusama101@gmail.com', student_id: '2113285119', name: 'Abu Sayeed Usama', phone: '01701052241' },
  { batch_code: 'BB6', email: 'sarkaranamika219@gmail.com', student_id: '2113285120', name: 'Anamika Sarker', phone: '01984681506' },
  { batch_code: 'BB6', email: 'alimdwahab2@gmail.com', student_id: '2113285121', name: 'Md. Wahab Ali', phone: '01782057554' },
  { batch_code: 'BB6', email: 'shuvodeeppaul643@gmail.com', student_id: '2113285122', name: 'Shuvodeep Kumer Paul', phone: '01878358817' },
  { batch_code: 'BB6', email: 'ahmedshojib180@gmail.com', student_id: '2113285124', name: 'Mohammad Oliur Rahman', phone: '01795337829' },
  { batch_code: 'BB6', email: 'ahmedshojib180@gmail.com', student_id: '2113285124', name: 'Mohan Oliur Rahman', phone: '01795337829' },
  { batch_code: 'BB6', email: 'imranhasanrimon5@gmail.com', student_id: '2113285125', name: 'Imran Hosen Rimon', phone: '01743621957' },
  { batch_code: 'BB6', email: 'alennazmul2002@gmail.com', student_id: '2113285126', name: 'Md. Nazmul Huda', phone: '01309340393' },
  { batch_code: 'BB6', email: 'dola1515.ds@gmail.com', student_id: '2113285128', name: 'Dola Saha', phone: '01401091741' },
  { batch_code: 'BB6', email: 'sarkarrkmaruf11332291@gmail.com', student_id: '2113285129', name: 'Md. Maruf Miah', phone: '01678856873' },
  { batch_code: 'BB6', email: 'rimonali111999@gmail.com', student_id: '2113285130', name: 'Md Rimon Ali', phone: '01995728362' },
  { batch_code: 'BB6', email: 'noyonahmed5396@gmail.com', student_id: '2113285131', name: 'Md Saharuf Hossen', phone: '01740037293' },
  { batch_code: 'BB6', email: 'mdsayeryes@gmail.com', student_id: '2113285132', name: 'Md. Ariful Islam', phone: '+8801975408428' },
  { batch_code: 'BB6', email: 'samiasultana642@gmail.com', student_id: '2113285133', name: 'Samia Khatun', phone: '01568929717' },
  { batch_code: 'BB6', email: 'samiasultana642@gmail.com', student_id: '2113285133', name: 'Samia Khatun', phone: '01568929717' },
  { batch_code: 'BB6', email: 'saadnahid456@gmail.com', student_id: '2113285135', name: 'Saad Bin Abdul Hai', phone: '01748788939' },
  { batch_code: 'BB6', email: 'mdjoshimchowdhury420@gmail.com', student_id: '2113285136', name: 'MD. JOSHIM UDDIN', phone: '01943414314' },
  { batch_code: 'BB6', email: 'rifatho422@gmail.com', student_id: '2113285138', name: 'Md. Rifath', phone: '01884137865' },
  { batch_code: 'BB6', email: 'rifatho422@gmail.com', student_id: '2113285138', name: 'Md. Rifath', phone: '01884137865' },
  { batch_code: 'BB6', email: 'haqnajmul761@gmail.com', student_id: '2113285139', name: 'Najmul Haq', phone: '01865958928' },
  { batch_code: 'BB6', email: 'taijul227580@gmail.com', student_id: '2113285140', name: 'MD TAIJUL ISLAM', phone: '01908732870' },
  { batch_code: 'BB6', email: 'taijul227580@gmail.com', student_id: '2113285140', name: 'MD TAWJUL ISLAM', phone: '01908732870' },
  { batch_code: 'BB6', email: 'alaminshajed080@gmail.com', student_id: '2113285141', name: 'Md Al Amin', phone: '01305756035' },
  { batch_code: 'BB6', email: 'shibnathsarkar516@gmail.com', student_id: '2113285143', name: 'Shibnath Sarkar', phone: '01818456559' },
  { batch_code: 'BB6', email: 's2113285143@ru.ac.bd', student_id: '2113285143', name: 'Shibnath Sarkar', phone: '01818456559' },
  { batch_code: 'BB6', email: 'tani06907@gmail.com', student_id: '2113285144', name: 'Shaheda akter tania', phone: '01940007349' },
  { batch_code: 'BB6', email: 'ibrahim.ru219@gmail.com', student_id: '2113285146', name: 'Md Ibrahim', phone: '01842552219' },
  { batch_code: 'BB6', email: 'bitternasim@gmail.com', student_id: '2113285147', name: 'Md. Nasim Khan', phone: '01949-798376' },
  { batch_code: 'BB6', email: 'shabbirrahman3405@gmail.com', student_id: '2113285148', name: 'Md Sabbir Hossain', phone: '01708947041' },
  { batch_code: 'BB6', email: 'shabbirrahman3405@gmail.com', student_id: '2113285148', name: 'Md Sabbir Hossain', phone: '01708947041' },
  { batch_code: 'BB6', email: 'asfirahman602@gmail.com', student_id: '2113285150', name: 'Md Masud Rana', phone: '01928574624' },
  { batch_code: 'BB6', email: 'muntasirfahim692@gmail.com', student_id: '2113285151', name: 'Fahim Muntasir', phone: '01714196143' },
  { batch_code: 'BB6', email: 'muntasirfahim692@gmail.com', student_id: '2113285151', name: 'Fahim Muntasir', phone: '01714196143' },
  { batch_code: 'BB6', email: 'sontoshp744@gmail.com', student_id: '2113285152', name: 'Sontosh Pall', phone: '01306509327' },
  { batch_code: 'BB6', email: 'siammdmeftahuzzaman@gmail.com', student_id: '2113285153', name: 'Md.Meftahuzzaman siam', phone: '01727403190' },
  { batch_code: 'BB6', email: 'abdurrahmanrahim383@gmail.com', student_id: '2113285154', name: 'Abdur Rahman Rahim', phone: '01873364341' },
  { batch_code: 'BB6', email: 'rafiulprochhod@gmail.com', student_id: '2113285155', name: 'Md Rafiul Azam', phone: '01777861492' }
];
