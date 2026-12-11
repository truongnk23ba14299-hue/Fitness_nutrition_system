package com.fitness.service.auth;

import com.fitness.repository.UserRepository;
import com.fitness.service.util.PhoneNumbers;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String input) throws UsernameNotFoundException {
        String lookup = input == null ? "" : input.trim();
        if (PhoneNumbers.looksLikePhone(lookup)) {
            String normalized = PhoneNumbers.normalize(lookup);
            if (normalized != null) {
                lookup = normalized;
            }
        }
        // Tìm user bằng Email, Username hoặc SĐT
        return userRepository.findByLoginId(lookup)
                .orElseThrow(() -> new UsernameNotFoundException(
                        "Không tìm thấy người dùng với thông tin: " + input
                ));
    }
}