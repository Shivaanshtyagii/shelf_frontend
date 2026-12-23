export type Member = { id: string; email: string; displayName: string; verified: boolean; photoAssetId: string | null; role: "MEMBER" | "MODERATOR" };

export type Profile = {
  collegeCode: string | null;
  fullName: string | null;
  contactEmail: string | null;
  mobileNumber: string | null;
  collegeName: string | null;
  course: string | null;
  specialisation: string | null;
  semester: number | null;
  studyYear: number | null;
  graduationYear: number | null;
  about: string | null;
  profileVersion: number;
};
