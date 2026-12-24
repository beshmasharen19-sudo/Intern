
const INTERNSHIPS_KEY = "internconnectInternships";
const USERS_KEY = "internconnectUsers";
const CURRENT_USER_KEY = "internconnectUser";
const APPLICATIONS_KEY = "internconnectApplications";
const CAREERS_KEY = "internconnectCareerOpportunities";
const HIDDEN_DEFAULT_INTERNSHIPS_KEY = "internconnectHiddenDefaultInternships";
const EDITED_DEFAULT_INTERNSHIPS_KEY = "internconnectEditedDefaultInternships";
const SETTINGS_KEY = "internconnectPlatformSettings";
// =====================================
// COMMON FUNCTIONS
// =====================================

function readData(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function notifyChanges() {
  window.dispatchEvent(new Event("internconnect-update"));
}

// =====================================
// STUDENT USERS
// =====================================

export function getUsers() {
  const users = readData(USERS_KEY);
  const currentUser = getCurrentUser();

  if (
    currentUser &&
    !users.some((user) => user.email === currentUser.email)
  ) {
    users.push(currentUser);
  }

  return users;
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_USER_KEY));
  } catch {
    return null;
  }
}

export function saveUser(name, email) {
  const users = getUsers();

  const existingUser = users.find(
    (user) => user.email.toLowerCase() === email.toLowerCase()
  );

  if (existingUser) {
    return {
      success: false,
      message: "This email is already registered.",
    };
  }

  const student = {
    id: crypto.randomUUID(),
    name,
    email,
    role: "student",
    createdAt: new Date().toISOString(),
  };

  users.push(student);

  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(student));

  notifyChanges();

  return { success: true, user: student };
}

// =====================================
// APPLICATIONS
// =====================================

export function getApplications() {
  return readData(APPLICATIONS_KEY);
}

export function saveApplication(application) {
  const applications = getApplications();

  const alreadyApplied = applications.some(
    (item) =>
      item.studentEmail === application.studentEmail &&
      item.internshipId === application.internshipId
  );

  if (alreadyApplied) {
    return {
      success: false,
      message: "You have already applied for this internship.",
    };
  }

  applications.push(application);

  localStorage.setItem(
    APPLICATIONS_KEY,
    JSON.stringify(applications)
  );

  notifyChanges();

  return { success: true };
}

export function updateApplicationStatus(applicationId, status) {
  const applications = getApplications();
  const now = new Date().toISOString();

  const updatedApplications = applications.map((application) => {
    if (application.id !== applicationId) return application;

    const history = application.statusHistory || [
      {
        status: application.status || "Pending",
        changedAt: application.appliedAt || application.createdAt || now,
        changedBy: "System",
      },
    ];

    // Don't add a duplicate history entry if the status hasn't changed.
    if (application.status === status) return application;

    return {
      ...application,
      status,
      statusHistory: [
        ...history,
        {
          status,
          changedAt: now,
          changedBy: "Administrator",
        },
      ],
    };
  });

  localStorage.setItem(
    "internconnectApplications",
    JSON.stringify(updatedApplications)
  );

  window.dispatchEvent(new Event("internconnect-update"));
}

// =====================================
// INTERNSHIPS
// =====================================

// Get internships added by the admin
export function getAddedInternships() {
  return readData(INTERNSHIPS_KEY);
}
// Get edited default internships
export function getEditedDefaultInternships() {
  try {
    return JSON.parse(
      localStorage.getItem(EDITED_DEFAULT_INTERNSHIPS_KEY)
    ) || [];
  } catch {
    return [];
  }
}

// Update a default internship
export function updateDefaultInternship(id, updatedData) {
  const editedInternships = getEditedDefaultInternships();

  const existing = editedInternships.find(
    (item) => item.id === id
  );

  const updated = existing
    ? editedInternships.map((item) =>
        item.id === id ? { ...item, ...updatedData } : item
      )
    : [...editedInternships, { id, ...updatedData }];

  localStorage.setItem(
    EDITED_DEFAULT_INTERNSHIPS_KEY,
    JSON.stringify(updated)
  );

  notifyChanges();
}
// Add a new internship
export function saveInternship(internship) {
  const addedInternships = getAddedInternships();
  
  const newInternship = {
    ...internship,
    id: crypto.randomUUID(),
    status: "Accepting applications",
    applicants: 0,
    createdAt: new Date().toISOString(),
  };

  addedInternships.push(newInternship);

  localStorage.setItem(
    INTERNSHIPS_KEY,
    JSON.stringify(addedInternships)
  );

  notifyChanges();

  return newInternship;
}

// Delete an admin-added internship
export function deleteInternship(internshipId) {
  const updatedInternships = getAddedInternships().filter(
    (internship) => internship.id !== internshipId
  );

  localStorage.setItem(
    INTERNSHIPS_KEY,
    JSON.stringify(updatedInternships)
  );

  notifyChanges();
}

export function updateInternship(internshipId, updatedData) {
  const addedInternships = getAddedInternships();

  const isAddedInternship = addedInternships.some(
    (item) => item.id === internshipId
  );

  if (isAddedInternship) {
    const updatedInternships = addedInternships.map((item) =>
      item.id === internshipId
        ? { ...item, ...updatedData }
        : item
    );

    localStorage.setItem(
      INTERNSHIPS_KEY,
      JSON.stringify(updatedInternships)
    );
  } else {
    updateDefaultInternship(internshipId, updatedData);
    return;
  }

  notifyChanges();
}
// Hide default internships without deleting their original data
export function getHiddenDefaultInternshipIds() {
  try {
    return (
      JSON.parse(
        localStorage.getItem(HIDDEN_DEFAULT_INTERNSHIPS_KEY)
      ) || []
    );
  } catch {
    return [];
  }
}

export function hideDefaultInternship(id) {
  const ids = getHiddenDefaultInternshipIds();

  if (!ids.includes(id)) {
    ids.push(id);
  }

  localStorage.setItem(
    HIDDEN_DEFAULT_INTERNSHIPS_KEY,
    JSON.stringify(ids)
  );

  notifyChanges();
}

// =====================================
// CAREER OPPORTUNITIES
// =====================================

export function getCareerOpportunities() {
  const saved = localStorage.getItem(CAREERS_KEY);

  // Add the default Coordinator role only on first use
  if (saved === null) {
    const defaultJobs = [
      {
        id: "coordinator-001",
        title: "Coordinator",
        company: "InternConnect",
        location: "Chennai",
        workMode: "Hybrid",
        jobType: "Full-time",
        salary: "As per company policy",
        description:
          "Coordinate communication between students and partner companies.",
        responsibilities:
          "Communicate with students\nConfirm application interest\nCoordinate with companies\nProvide application updates",
        status: "Published",
      },
    ];

    localStorage.setItem(
      CAREERS_KEY,
      JSON.stringify(defaultJobs)
    );

    return defaultJobs;
  }

  try {
    return JSON.parse(saved) || [];
  } catch {
    return [];
  }
}

// Add a new career opportunity
export function saveCareerOpportunity(job) {
  const items = getCareerOpportunities();

  const newJob = {
    ...job,
    id: crypto.randomUUID(),
    status: job.status || "Published",
    createdAt: new Date().toISOString(),
  };

  items.push(newJob);

  localStorage.setItem(
    CAREERS_KEY,
    JSON.stringify(items)
  );

  notifyChanges();

  return newJob;
}

// Edit an existing career opportunity
export function updateCareerOpportunity(id, updatedData) {
  const updated = getCareerOpportunities().map((job) =>
    job.id === id
      ? { ...job, ...updatedData }
      : job
  );

  localStorage.setItem(
    CAREERS_KEY,
    JSON.stringify(updated)
  );

  notifyChanges();
}

// Delete a career opportunity
export function deleteCareerOpportunity(id) {
  const updated = getCareerOpportunities().filter(
    (job) => job.id !== id
  );

  localStorage.setItem(
    CAREERS_KEY,
    JSON.stringify(updated)
  );

  notifyChanges();
}

// =====================================
// PLATFORM PREFERENCES
// =====================================

export function getPlatformSettings() {
  try {
    return (
      JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {
        platformName: "InternConnect",
        contactEmail: "",
        announcement: "",
        notifications: true,
      }
    );
  } catch {
    return {
      platformName: "InternConnect",
      contactEmail: "",
      announcement: "",
      notifications: true,
    };
  }
}

export function savePlatformSettings(settings) {
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify(settings)
  );

  notifyChanges();
}


const COORDINATOR_NOTES_KEY = "internconnectCoordinatorNotes";


// =====================================
// PRIVATE COORDINATOR NOTES
// =====================================

export function getCoordinatorNotes(applicationId) {
  return readData(COORDINATOR_NOTES_KEY).filter(
    (note) => note.applicationId === applicationId
  );
}

export function addCoordinatorNote(applicationId, noteText) {
  if (!noteText?.trim()) {
    return { success: false, message: "Please enter a note." };
  }

  const notes = readData(COORDINATOR_NOTES_KEY);

  const newNote = {
    id: crypto.randomUUID(),
    applicationId,
    note: noteText.trim(),
    createdAt: new Date().toISOString(),
  };

  notes.push(newNote);

  localStorage.setItem(
    COORDINATOR_NOTES_KEY,
    JSON.stringify(notes)
  );

  notifyChanges();

  return { success: true, note: newNote };
}

// =====================================
// CONTACT / CALL HISTORY
// =====================================

const CONTACT_HISTORY_KEY = "internconnectContactHistory";

export function getContactHistory(applicationId) {
  return readData(CONTACT_HISTORY_KEY).filter(
    (item) => item.applicationId === applicationId
  );
}

export function addContactRecord({
  applicationId,
  contactType,
  outcome,
  notes = "",
}) {
  const records = readData(CONTACT_HISTORY_KEY);

  const newRecord = {
    id: crypto.randomUUID(),
    applicationId,
    contactType,
    outcome,
    notes,
    createdAt: new Date().toISOString(),
  };

  records.push(newRecord);

  localStorage.setItem(
    CONTACT_HISTORY_KEY,
    JSON.stringify(records)
  );

  notifyChanges();

  return newRecord;
}

// =====================================
// CAREER ENQUIRIES
// =====================================

const CAREER_ENQUIRIES_KEY = "internconnectCareerEnquiries";
const CAREER_ENQUIRY_NOTES_KEY = "internconnectCareerEnquiryNotes";

// Get all career enquiries
export function getCareerEnquiries() {
  return readData(CAREER_ENQUIRIES_KEY);
}

// Submit a new career enquiry
export function saveCareerEnquiry(enquiry) {
  const enquiries = getCareerEnquiries();

  const newEnquiry = {
    ...enquiry,
    id: crypto.randomUUID(),
    status: "New",
    response: "",
    createdAt: new Date().toISOString(),
  };

  enquiries.push(newEnquiry);

  localStorage.setItem(
    CAREER_ENQUIRIES_KEY,
    JSON.stringify(enquiries)
  );

  notifyChanges();

  return { success: true, enquiry: newEnquiry };
}

// Update career enquiry
export function updateCareerEnquiry(id, updatedData) {
  const updated = getCareerEnquiries().map((enquiry) =>
    enquiry.id === id
      ? { ...enquiry, ...updatedData }
      : enquiry
  );

  localStorage.setItem(
    CAREER_ENQUIRIES_KEY,
    JSON.stringify(updated)
  );

  notifyChanges();
}

// Send admin response to applicant
export function sendCareerEnquiryResponse(id, response) {
  if (!response?.trim()) {
    return {
      success: false,
      message: "Please enter a response.",
    };
  }

  updateCareerEnquiry(id, {
    response: response.trim(),
    status: "Responded",
    respondedAt: new Date().toISOString(),
  });

  return { success: true };
}

// Update enquiry status
export function updateCareerEnquiryStatus(id, status) {
  updateCareerEnquiry(id, { status });
}

// Delete career enquiry and its private notes
export function deleteCareerEnquiry(id) {
  const updated = getCareerEnquiries().filter(
    (enquiry) => enquiry.id !== id
  );

  localStorage.setItem(
    CAREER_ENQUIRIES_KEY,
    JSON.stringify(updated)
  );

  const notes = readData(CAREER_ENQUIRY_NOTES_KEY).filter(
    (note) => note.enquiryId !== id
  );

  localStorage.setItem(
    CAREER_ENQUIRY_NOTES_KEY,
    JSON.stringify(notes)
  );

  notifyChanges();
}

// Get private notes for one enquiry
export function getCareerEnquiryNotes(enquiryId) {
  return readData(CAREER_ENQUIRY_NOTES_KEY).filter(
    (note) => note.enquiryId === enquiryId
  );
}

// Add private admin note
export function addCareerEnquiryNote(enquiryId, noteText) {
  if (!noteText?.trim()) {
    return {
      success: false,
      message: "Please enter a note.",
    };
  }

  const notes = readData(CAREER_ENQUIRY_NOTES_KEY);

  const newNote = {
    id: crypto.randomUUID(),
    enquiryId,
    note: noteText.trim(),
    createdAt: new Date().toISOString(),
  };

  notes.push(newNote);

  localStorage.setItem(
    CAREER_ENQUIRY_NOTES_KEY,
    JSON.stringify(notes)
  );

  notifyChanges();

  return { success: true, note: newNote };
}
