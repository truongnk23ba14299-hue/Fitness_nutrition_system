package com.fitness.dto.auth;

public record GoogleUserInfo (
    String googleId,
    String email,
    String name,
    String picture
){}
