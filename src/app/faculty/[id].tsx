import { useFacultyPhoto } from "@/hooks/use-faculty-photo";
import { Container } from "@/components/ui/container";
import { FacultyImageViewer } from "@/components/faculty/faculty-image-viewer";
import { TeachingNow } from "@/components/faculty/teaching-now";
import { Toast } from "@/components/shared/ui/molecules/toast";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { faculties } from "@/data/faculty";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { facultyPlaces } from "@/utils/campus-map/places";
import { copyText } from "@/utils/copy-text";
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { Fragment, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";

export default function FacultyDetailScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const { id } = useLocalSearchParams<{ id: string }>();
  const [isImageViewerVisible, setIsImageViewerVisible] = useState(false);

  const faculty = useMemo(() => {
    return faculties.find((f) => f.id === id);
  }, [id]);

  const cabins = useMemo(() => (faculty ? facultyPlaces(faculty) : []), [faculty]);

  const imageUrl = useFacultyPhoto(faculty?.imageUrl);

  if (!faculty) {
    return (
      <Container>
        <View className="flex-1 items-center justify-center gap-4">
          <Ionicons
            name="person-outline"
            size={48}
            color={theme.textSecondary}
          />
          <Text className="text-base" style={{ color: theme.textSecondary }}>
            Faculty not found
          </Text>
          <Pressable onPress={() => router.back()} className="mt-4">
            <Text
              className="text-[15px] font-medium"
              style={{ color: Colors.status.info }}
            >
              Go Back
            </Text>
          </Pressable>
        </View>
      </Container>
    );
  }

  const handlePhone = () => {
    if (faculty.contact.phone) {
      const phone = faculty.contact.phone.replace(/[^0-9+]/g, "");
      Linking.openURL(`tel:${phone}`);
    }
  };

  const handleEmail = () => {
    if (faculty.contact.email) {
      Linking.openURL(`mailto:${faculty.contact.email}`);
    }
  };

  const handleWebpage = () => {
    if (faculty.page.link) {
      Linking.openURL(faculty.page.link);
    }
  };

  const handleCopyContact = async (value: string, label: string) => {
    if (await copyText(value)) {
      Toast.show(`${label} copied`, { type: "success" });
    } else {
      Toast.show(`Could not copy ${label.toLowerCase()}`, { type: "error" });
    }
  };

  return (
    <Container>
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4 pb-8"
        showsVerticalScrollIndicator={false}
      >
        {/* header with back button */}
        <View className="mb-4">
          <Pressable
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.backgroundSecondary }}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={20} color={theme.text} />
          </Pressable>
        </View>

        {/* profile section */}
        <View className="mb-6 items-center">
          {faculty.imageUrl ? (
            <Pressable
              onPress={() => setIsImageViewerVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={`View ${faculty.name} profile image`}
              className="mb-4"
            >
              <Image
                source={{ uri: imageUrl }}
                className="h-[100px] w-[100px] rounded-full"
                contentFit="cover"
                style={{ height: 100, width: 100, borderRadius: 999 }}
              />
            </Pressable>
          ) : (
            <View
              className="mb-4 h-[100px] w-[100px] items-center justify-center rounded-full"
              style={{ backgroundColor: theme.backgroundSecondary }}
            >
              <Ionicons name="person" size={48} color={theme.textSecondary} />
            </View>
          )}

          <Text
            className="text-[22px] font-bold text-center"
            style={{ color: theme.text }}
          >
            {faculty.name}
          </Text>
          <Text
            className="mt-1 text-[15px] text-center"
            style={{ color: theme.textSecondary }}
          >
            {faculty.designation}
          </Text>

          {faculty.additionalRole && (
            <Text
              className="mt-2 text-[13px] font-medium text-center"
              style={{ color: Colors.status.info }}
            >
              {faculty.additionalRole}
            </Text>
          )}
        </View>

        {/* quick actions */}
        <View className="mb-6 flex-row gap-4">
          {faculty.contact.phone && (
            <Pressable
              className="flex-1 items-center justify-center gap-1.5 rounded-xl py-4"
              style={{ backgroundColor: theme.backgroundSecondary }}
              onPress={handlePhone}
            >
              <Ionicons name="call" size={22} color={Colors.status.success} />
              <Text
                className="text-[12px] font-medium"
                style={{ color: theme.text }}
              >
                Call
              </Text>
            </Pressable>
          )}
          {faculty.contact.email && (
            <Pressable
              className="flex-1 items-center justify-center gap-1.5 rounded-xl py-4"
              style={{ backgroundColor: theme.backgroundSecondary }}
              onPress={handleEmail}
            >
              <Ionicons name="mail" size={22} color={Colors.status.info} />
              <Text
                className="text-[12px] font-medium"
                style={{ color: theme.text }}
              >
                Email
              </Text>
            </Pressable>
          )}
          {faculty.page.link && (
            <Pressable
              className="flex-1 items-center justify-center gap-1.5 rounded-xl py-4"
              style={{ backgroundColor: theme.backgroundSecondary }}
              onPress={handleWebpage}
            >
              <Ionicons name="globe" size={22} color={Colors.status.warning} />
              <Text
                className="text-[12px] font-medium"
                style={{ color: theme.text }}
              >
                Website
              </Text>
            </Pressable>
          )}
        </View>

        <TeachingNow facultyId={faculty.id} />

        {/* contact details */}
        <View
          className="mb-4 rounded-xl p-4"
          style={{ backgroundColor: theme.backgroundSecondary }}
        >
          <View className="mb-3 flex-row items-center justify-between gap-3">
            <Text className="text-[16px] font-semibold" style={{ color: theme.text }}>
              Contact
            </Text>
            {cabins.length > 0 ? (
              // Two cabins share one button, and each half leads to its own.
              <View className="h-11 flex-row items-center overflow-hidden rounded-2xl" style={{ backgroundColor: theme.amberSoft }}>
                {cabins.map((cabin, index) => (
                  <Fragment key={cabin.id}>
                    {index > 0 ? <View className="h-5 w-px opacity-30" style={{ backgroundColor: theme.onAmber }} /> : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Show the way to the cabin, ${cabin.tag}`}
                      onPress={() =>
                        router.push({
                          pathname: "/campus-map",
                          params: { faculty: faculty.id, room: cabin.tag },
                        })
                      }
                      className={`h-full flex-row items-center gap-2 active:opacity-60 ${cabins.length > 1 ? "px-3" : "px-4"}`}
                    >
                      <Text className="text-[15px] font-semibold" style={{ color: theme.onAmber }}>
                        {cabin.tag}
                      </Text>
                      {index === cabins.length - 1 ? <Ionicons name="navigate" size={15} color={theme.onAmber} /> : null}
                    </Pressable>
                  </Fragment>
                ))}
              </View>
            ) : faculty.contact.room ? (
              // Not on the campus map, so there is no way to show.
              <View accessible accessibilityLabel={`Cabin ${faculty.contact.room}`} className="shrink flex-row items-center gap-2">
                <Ionicons name="location-outline" size={16} color={theme.textSecondary} />
                <Text className="shrink text-[14px]" style={{ color: theme.text }}>
                  {faculty.contact.room}
                </Text>
              </View>
            ) : null}
          </View>

          {faculty.contact.phone && (
            <View className="mb-4 flex-row items-center gap-4">
              <Ionicons
                name="call-outline"
                size={18}
                color={theme.textSecondary}
              />
              <View className="flex-1">
                <Text
                  className="mb-0.5 text-[11px] uppercase tracking-[0.5px]"
                  style={{ color: theme.textSecondary }}
                >
                  Phone
                </Text>
                <Text className="text-[14px]" style={{ color: theme.text }}>
                  {faculty.contact.phone}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  void handleCopyContact(
                    faculty.contact.phone ?? "",
                    "Phone number",
                  )
                }
                accessibilityRole="button"
                accessibilityLabel="Copy phone number"
                className="h-11 w-11 items-center justify-center rounded-full active:opacity-60"
              >
                <Ionicons
                  name="copy-outline"
                  size={20}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
          )}

          {faculty.contact.email && (
            <View className="flex-row items-center gap-4">
              <Ionicons
                name="mail-outline"
                size={18}
                color={theme.textSecondary}
              />
              <View className="flex-1">
                <Text
                  className="mb-0.5 text-[11px] uppercase tracking-[0.5px]"
                  style={{ color: theme.textSecondary }}
                >
                  Email
                </Text>
                <Text className="text-[14px]" style={{ color: theme.text }}>
                  {faculty.contact.email}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  void handleCopyContact(
                    faculty.contact.email ?? "",
                    "Email address",
                  )
                }
                accessibilityRole="button"
                accessibilityLabel="Copy email address"
                className="h-11 w-11 items-center justify-center rounded-full active:opacity-60"
              >
                <Ionicons
                  name="copy-outline"
                  size={20}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
          )}
        </View>

        {/* areas of expertise */}
        {faculty.areas.length > 0 && (
          <View
            className="mb-4 rounded-xl p-4"
            style={{ backgroundColor: theme.backgroundSecondary }}
          >
            <Text
              className="mb-4 text-[16px] font-semibold"
              style={{ color: theme.text }}
            >
              Areas of Expertise
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {faculty.areas.map((area, index) => (
                <View
                  key={index}
                  className="rounded-full px-4 py-1.5"
                  style={{
                    backgroundColor: isDark
                      ? Colors.gray[800]
                      : Colors.gray[200],
                  }}
                >
                  <Text className="text-[13px]" style={{ color: theme.text }}>
                    {area}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* qualification */}
        {faculty.qualification && (
          <View
            className="mb-4 rounded-xl p-4"
            style={{ backgroundColor: theme.backgroundSecondary }}
          >
            <Text
              className="mb-4 text-[16px] font-semibold"
              style={{ color: theme.text }}
            >
              Qualification
            </Text>
            <Text
              className="text-[14px] leading-5"
              style={{ color: theme.textSecondary }}
            >
              {faculty.qualification}
            </Text>
          </View>
        )}
      </ScrollView>
      {faculty.imageUrl ? (
        <FacultyImageViewer
          imageUrl={imageUrl ?? faculty.imageUrl}
          facultyName={faculty.name}
          designation={faculty.designation}
          visible={isImageViewerVisible}
          onClose={() => setIsImageViewerVisible(false)}
        />
      ) : null}
    </Container>
  );
}
