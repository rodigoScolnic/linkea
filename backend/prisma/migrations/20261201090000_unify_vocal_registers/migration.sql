-- Keep existing artist profiles and opportunity filters compatible with the canonical label.
UPDATE "Profile"
SET "vocalRegister" = 'Mezzosoprano'
WHERE "vocalRegister" = 'Mezzo';

UPDATE "Opportunity"
SET "vocalRegisters" = array_replace("vocalRegisters", 'Mezzo', 'Mezzosoprano')
WHERE 'Mezzo' = ANY("vocalRegisters");
