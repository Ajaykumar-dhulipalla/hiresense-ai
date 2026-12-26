package com.hiresense.dto;

import com.hiresense.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterRequest {

    @NotBlank(message = "Full name is required.")
    @Size(min = 2, max = 60, message = "Full name must be between 2 and 60 characters.")
    private String fullName;

    @NotBlank(message = "Email address is required.")
    @Email(message = "Please enter a valid email address.")
    private String email;

    @NotBlank(message = "Password is required.")
    @Pattern(
        regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&#^()_+\\-={}\\[\\]:;\"'<>,./|~`])[^\\s]{8,}$",
        message = "Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character (no spaces)."
    )
    private String password;

    @NotNull(message = "Please select a role.")
    private Role role; // CANDIDATE or RECRUITER
}